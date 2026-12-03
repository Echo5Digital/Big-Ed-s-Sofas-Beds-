const { prisma } = require("@big-eds/database");
const inventoryService = require("./inventory.service");

// Runs against the real dev database (same convention as purchasing.service.test.js
// and counts.service.test.js — no Prisma mock layer). Covers two additions:
//
// 1. Floor/display hold — a new StockBalance.floorHold bucket, excluded
//    from availableToSell exactly like quarantined, but distinct from it
//    (a floor-held unit is in sellable condition, it's just held back).
// 2. Real in-transit transfers — transferStock used to move stock between
//    locations in one instant step; it's now split into initiateTransfer
//    (decrements source onHand, creates an IN_TRANSIT Transfer) and
//    completeTransfer (increments destination onHand, marks COMPLETED),
//    with cancelTransfer to restore the source if a shipment never arrives.
describe("inventory.service — floor hold and in-transit transfers", () => {
  let locationA;
  let locationB;
  let category;
  let product;
  let variant;

  beforeAll(async () => {
    category = await prisma.category.create({
      data: { name: "Inventory Service Test Category", slug: `inventory-service-test-category-${Date.now()}` },
    });
    locationA = await prisma.location.create({ data: { name: "Inventory Service Test Warehouse A", type: "WAREHOUSE" } });
    locationB = await prisma.location.create({ data: { name: "Inventory Service Test Warehouse B", type: "WAREHOUSE" } });
    product = await prisma.product.create({
      data: { name: "Inventory Service Test Sofa", slug: `inventory-service-test-sofa-${Date.now()}`, status: "ACTIVE", categoryId: category.id },
    });
    variant = await prisma.variant.create({
      data: { productId: product.id, sku: `INVENTORY-SERVICE-TEST-${Date.now()}`, name: "Default", priceCents: 10000 },
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { entityType: { in: ["Transfer"] } } });
    await prisma.stockMovement.deleteMany({ where: { variantId: variant.id } });
    await prisma.transfer.deleteMany({ where: { variantId: variant.id } });
    await prisma.stockBalance.deleteMany({ where: { variantId: variant.id } });
    await prisma.variant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.location.deleteMany({ where: { id: { in: [locationA.id, locationB.id] } } });
    await prisma.category.delete({ where: { id: category.id } });
  });

  async function seedBalance(locationId, onHand) {
    await prisma.stockBalance.upsert({
      where: { variantId_locationId: { variantId: variant.id, locationId } },
      update: { onHand, reserved: 0, quarantined: 0, floorHold: 0 },
      create: { variantId: variant.id, locationId, onHand },
    });
  }

  async function getBalance(locationId) {
    return prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId } },
    });
  }

  describe("floor hold", () => {
    it("holdForFloorDisplay moves quantity into floorHold and excludes it from availableToSell", async () => {
      await seedBalance(locationA.id, 10);

      await inventoryService.holdForFloorDisplay({
        variantId: variant.id,
        locationId: locationA.id,
        quantity: 1,
        reasonCode: "showroom_floor_model",
        performedById: null,
      });

      const balance = await getBalance(locationA.id);
      expect(balance.floorHold).toBe(1);
      expect(balance.onHand).toBe(10);
      expect(inventoryService.availableToSell(balance)).toBe(9);

      const movement = await prisma.stockMovement.findFirst({
        where: { variantId: variant.id, locationId: locationA.id, type: "FLOOR_HOLD" },
        orderBy: { createdAt: "desc" },
      });
      expect(movement).not.toBeNull();
      expect(movement.quantity).toBe(1);
    });

    it("rejects holding more than is currently available to sell", async () => {
      await seedBalance(locationA.id, 1);

      await expect(
        inventoryService.holdForFloorDisplay({
          variantId: variant.id,
          locationId: locationA.id,
          quantity: 2,
          reasonCode: "showroom_floor_model",
          performedById: null,
        })
      ).rejects.toThrow(/Insufficient stock available to floor-hold/);
    });

    it("releaseFloorHold returns the quantity to availableToSell", async () => {
      await seedBalance(locationA.id, 10);
      await inventoryService.holdForFloorDisplay({
        variantId: variant.id,
        locationId: locationA.id,
        quantity: 2,
        reasonCode: "showroom_floor_model",
        performedById: null,
      });

      await inventoryService.releaseFloorHold({
        variantId: variant.id,
        locationId: locationA.id,
        quantity: 2,
        reasonCode: "floor_model_sold",
        performedById: null,
      });

      const balance = await getBalance(locationA.id);
      expect(balance.floorHold).toBe(0);
      expect(inventoryService.availableToSell(balance)).toBe(10);

      const movement = await prisma.stockMovement.findFirst({
        where: { variantId: variant.id, locationId: locationA.id, type: "FLOOR_HOLD_RELEASE" },
        orderBy: { createdAt: "desc" },
      });
      expect(movement).not.toBeNull();
    });

    it("rejects releasing more than is currently floor-held", async () => {
      await seedBalance(locationA.id, 10);
      await inventoryService.holdForFloorDisplay({
        variantId: variant.id,
        locationId: locationA.id,
        quantity: 1,
        reasonCode: "showroom_floor_model",
        performedById: null,
      });

      await expect(
        inventoryService.releaseFloorHold({
          variantId: variant.id,
          locationId: locationA.id,
          quantity: 2,
          reasonCode: "floor_model_sold",
          performedById: null,
        })
      ).rejects.toThrow(/Floor-held quantity is less than the requested release/);
    });
  });

  describe("in-transit transfers", () => {
    it("initiateTransfer decrements the source immediately but does NOT credit the destination yet", async () => {
      await seedBalance(locationA.id, 10);
      await seedBalance(locationB.id, 0);

      const transfer = await inventoryService.initiateTransfer({
        variantId: variant.id,
        fromLocationId: locationA.id,
        toLocationId: locationB.id,
        quantity: 3,
        performedById: null,
      });
      expect(transfer.status).toBe("IN_TRANSIT");
      expect(transfer.completedAt).toBeNull();

      const fromBalance = await getBalance(locationA.id);
      const toBalance = await getBalance(locationB.id);
      expect(fromBalance.onHand).toBe(7);
      expect(toBalance.onHand).toBe(0);

      const movement = await prisma.stockMovement.findFirst({
        where: { referenceType: "Transfer", referenceId: transfer.id, type: "TRANSFER_OUT" },
      });
      expect(movement).not.toBeNull();
      expect(movement.quantity).toBe(3);
    });

    it("rejects initiating a transfer that exceeds available-to-sell at the source", async () => {
      await seedBalance(locationA.id, 2);

      await expect(
        inventoryService.initiateTransfer({
          variantId: variant.id,
          fromLocationId: locationA.id,
          toLocationId: locationB.id,
          quantity: 3,
          performedById: null,
        })
      ).rejects.toThrow(/Insufficient available stock at source location/);
    });

    it("completeTransfer credits the destination and marks the transfer COMPLETED", async () => {
      await seedBalance(locationA.id, 10);
      await seedBalance(locationB.id, 5);

      const transfer = await inventoryService.initiateTransfer({
        variantId: variant.id,
        fromLocationId: locationA.id,
        toLocationId: locationB.id,
        quantity: 4,
        performedById: null,
      });

      const completed = await inventoryService.completeTransfer({ transferId: transfer.id, performedById: null });
      expect(completed.status).toBe("COMPLETED");
      expect(completed.completedAt).not.toBeNull();

      const fromBalance = await getBalance(locationA.id);
      const toBalance = await getBalance(locationB.id);
      expect(fromBalance.onHand).toBe(6);
      expect(toBalance.onHand).toBe(9);

      const movement = await prisma.stockMovement.findFirst({
        where: { referenceType: "Transfer", referenceId: transfer.id, type: "TRANSFER_IN" },
      });
      expect(movement).not.toBeNull();
      expect(movement.quantity).toBe(4);
    });

    it("rejects completing a transfer that isn't IN_TRANSIT", async () => {
      await seedBalance(locationA.id, 10);
      await seedBalance(locationB.id, 0);
      const transfer = await inventoryService.initiateTransfer({
        variantId: variant.id,
        fromLocationId: locationA.id,
        toLocationId: locationB.id,
        quantity: 1,
        performedById: null,
      });
      await inventoryService.completeTransfer({ transferId: transfer.id, performedById: null });

      await expect(inventoryService.completeTransfer({ transferId: transfer.id, performedById: null })).rejects.toThrow(
        /Cannot complete a transfer in status COMPLETED/
      );
    });

    it("cancelTransfer restores the source's onHand and marks the transfer CANCELED", async () => {
      await seedBalance(locationA.id, 10);
      await seedBalance(locationB.id, 0);

      const transfer = await inventoryService.initiateTransfer({
        variantId: variant.id,
        fromLocationId: locationA.id,
        toLocationId: locationB.id,
        quantity: 5,
        performedById: null,
      });
      const afterInitiate = await getBalance(locationA.id);
      expect(afterInitiate.onHand).toBe(5);

      const canceled = await inventoryService.cancelTransfer({ transferId: transfer.id, performedById: null });
      expect(canceled.status).toBe("CANCELED");

      const afterCancel = await getBalance(locationA.id);
      const destBalance = await getBalance(locationB.id);
      expect(afterCancel.onHand).toBe(10);
      expect(destBalance.onHand).toBe(0);
    });

    it("rejects canceling a transfer that isn't IN_TRANSIT", async () => {
      await seedBalance(locationA.id, 10);
      await seedBalance(locationB.id, 0);
      const transfer = await inventoryService.initiateTransfer({
        variantId: variant.id,
        fromLocationId: locationA.id,
        toLocationId: locationB.id,
        quantity: 1,
        performedById: null,
      });
      await inventoryService.completeTransfer({ transferId: transfer.id, performedById: null });

      await expect(inventoryService.cancelTransfer({ transferId: transfer.id, performedById: null })).rejects.toThrow(
        /Cannot cancel a transfer in status COMPLETED/
      );
    });
  });
});
