// One-off generator: builds the two staff user-manual PDFs (Admin dashboard,
// POS cashier app) from the plain-language content defined in this file, and
// writes them as static files into apps/admin/public/guide/ — the admin
// app's Guide page links directly to those static files, nothing is
// generated at request time.
//
// Re-run this script whenever the manual content below changes:
//   node apps/api/scripts/generate-user-manuals.js
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const OUTPUT_DIR = path.join(__dirname, "..", "..", "admin", "public", "guide");
const SCREENSHOT_DIR = path.join(OUTPUT_DIR, "screenshots");
const ECHO5_LOGO = path.join(__dirname, "assets", "echo5-logo.png");

const BRAND_RED = "#8B1A1A";
const INK = "#222222";
const MUTED = "#555555";
const RULE = "#dddddd";

// Echo5 co-branding — kept subtle everywhere except the cover, per the
// store's own branding guidance: store identity stays primary, Echo5 is the
// software/technology partner credit, not a second product brand.
const ECHO5_COVER_BG = "#0b1220";
const ECHO5_SUPPORT_EMAIL = "sales@echo5digital.com";
const ECHO5_SUPPORT_PHONE = "+91 88913 28737";
const FOOTER_TEXT = `Powered by Echo5  |  Technical Support: ${ECHO5_SUPPORT_EMAIL} and ${ECHO5_SUPPORT_PHONE}`;

// --- Content -----------------------------------------------------------
// Each manual is a title + intro paragraph + a list of sections. Each
// section is one page/screen/feature: a plain-language "what it is" blurb,
// then a short list of what you can actually do there. Written for a
// first-time reader with no prior software experience — no jargon, no
// internal field names, just what you see and what happens when you act.

const ADMIN_MANUAL = {
  title: "Big Ed's Sofas & Beds",
  subtitle: "Admin Dashboard — User Manual",
  badgeLabel: "ADMIN USER MANUAL",
  intro:
    "This guide explains every screen in the Admin Dashboard, the website staff use to manage products, stock, orders, purchasing, and store reports. Read it top to bottom once, then keep it handy as a reference. Each section explains what you see on a screen and what you can do there, in plain language.",
  sections: [
    {
      heading: "Signing In",
      body: "When you open the Admin Dashboard, you'll see a sign-in screen asking for your email and password. Enter the details given to you by a manager and click Sign In. If you don't have access to a page, that page simply won't appear in your menu — this is normal and depends on your role.",
      bullets: [
        "Type your email and password, then click Sign In.",
        "Click the eye icon to show or hide your password while typing.",
        "If you only have a Cashier account, you'll be told to use the POS app instead — the Admin Dashboard is for office/warehouse/management tasks.",
      ],
    },
    {
      heading: "The Sidebar Menu",
      body: "The left-hand menu is how you move around the Dashboard. You'll only see the sections you're allowed to use — if something isn't listed here for you, ask a manager if you need access to it.",
      bullets: [
        "Dashboard — a quick snapshot of how the store is doing today.",
        "Products — add, edit, and manage everything sold in the store.",
        "Inventory — see and adjust how much stock you have, where it is.",
        "Purchase Orders — order new stock from suppliers.",
        "Messages — customer enquiries sent through the website.",
        "Suppliers — the list of companies you buy stock from.",
        "Orders — every sale, online or in-store.",
        "Payments — money collected, refunded, or still owed.",
        "Deliveries — reserved for a future delivery-scheduling feature (not active yet).",
        "Registers — cash register sessions and approvals.",
        "Reports — sales, stock, and staff performance summaries.",
        "Advertisement — send marketing emails to customers.",
        "Users — manage staff accounts and registered customers.",
        "Settings — change your own password.",
        "Guide — this manual, plus the POS manual, available as a PDF download any time.",
      ],
    },
    {
      heading: "Dashboard (Home Screen)",
      screenshot: "admin-dashboard.png",
      body: "This is the first thing you see after signing in (if you have access to it). It's a read-only overview — nothing here can be edited, it's just information to help you see how the store is doing right now.",
      bullets: [
        "See today's sales total, number of orders, and cash sales.",
        "See how many products are running low on stock, and how many are active.",
        "See new customer messages waiting to be read.",
        "A chart shows the sales trend over the last two weeks.",
        "A chart shows how many orders are in each stage (new, confirmed, canceled, closed).",
        "A 'Requires Attention' box lists stock that's low or out — click it to jump straight to those items.",
        "A 'Recent Orders' list shows the latest sales — click to see the full Orders page.",
        "Quick-action buttons let you jump straight to adding a product, creating a purchase order, receiving stock, or viewing inventory.",
      ],
    },
    {
      heading: "Products",
      screenshot: "admin-products.png",
      body: "This is where every item the store sells is listed and managed — sofas, beds, every color and size. Each product can have one or more variants (for example, the same sofa in different colors), and each variant has its own stock and price.",
      bullets: [
        "See every product with its Product ID (stock code), name, category, price, how much is available to sell, and whether it's Active, Draft, or Archived.",
        "Search by Product ID or product name, or filter by category.",
        "Tick the 'Deals' box on a row to feature that product on the store's Deals page.",
        "Click 'New Product' to add a brand-new item (see the next section).",
        "Click Edit on any row to change that product's details, or Delete to remove it. If a product already has sales or stock history, you'll be offered to Archive it instead of deleting — archiving hides it from the website but keeps its history safe.",
        "Click 'Bulk Import' to add or update many products at once from a spreadsheet file.",
        "Click 'Export All (CSV)' to download a spreadsheet of every product — useful for records or bulk editing outside the system.",
      ],
    },
    {
      heading: "Adding or Editing a Product",
      screenshot: "admin-product-new.png",
      body: "Whether you're creating a new product or editing an existing one, you'll fill in the same set of tabs. Take your time — accurate details here are what customers see on the website and what staff see everywhere else.",
      bullets: [
        "General tab — the product's name, web address (auto-filled, editable), Product ID, whether it's Active/Draft/Archived, its description, and its photos/videos. The first photo becomes the main image shown to customers.",
        "Inventory tab — the supplier you buy it from, what you pay for it (Purchase Price — only visible to certain staff), the price shown to customers, an optional strike-through 'was' price, the tax rate, and — only when first creating the product — how much stock to add straight away.",
        "Category tab — which category or categories the product appears under on the website.",
        "Attributes tab — optional details like color, material, and dimensions shown to customers.",
        "Linked Products tab — connect this product to a matching item (like a sofa and its matching loveseat) so customers see both.",
        "Warranty tab — mark the product as warrantied and add a note, shown publicly if ticked.",
        "Reviews tab (editing only) — approve or reject customer reviews that need moderation (1-3 star reviews are held for review before they go live).",
        "Click Create Product (or Save Changes) when you're done, or Cancel to discard.",
      ],
    },
    {
      heading: "Bulk Import",
      screenshot: "admin-bulk-import.png",
      body: "Instead of adding products one at a time, you can upload a spreadsheet (CSV file) listing many products at once. The system walks you through four simple steps.",
      bullets: [
        "Step 1 — Upload your CSV file.",
        "Step 2 — Map each spreadsheet column to the right product field, and fix anything the system doesn't recognize. Existing products are matched and updated by Product ID; everything else becomes a brand-new product.",
        "Step 3 — Optionally attach photos to the products you just imported.",
        "Step 4 — See a summary of what was added or updated.",
      ],
    },
    {
      heading: "Inventory",
      screenshot: "admin-inventory.png",
      body: "This page shows how much of each product you actually have, and where. Stock is tracked separately per location (for example, Showroom and Warehouse), and the number shown is always what's truly available to sell right now — it automatically leaves out anything already promised to a customer, damaged, or held back.",
      bullets: [
        "See every product's available stock at each location, plus a suggested reorder amount if it's running low.",
        "Search by Product ID or product name.",
        "Tick 'Low stock only' to see just the items that need attention, and filter further by supplier.",
        "Select multiple low-stock items and either increase their stock directly, or send them straight into a new Purchase Order.",
        "Click Adjust on any item to correct its stock count up or down (you must give a reason, e.g. 'damaged' or 'found in count').",
        "Click Transfer to move stock from one location to another. The stock leaves the source immediately but only becomes available at the destination once it's marked as received (see 'In-Transit Transfers' below).",
        "Click Floor Hold to set aside a unit for showroom display so it can't accidentally be sold, or to release a display unit back into sellable stock.",
        "At the top of the page, links take you to four related tools: Cycle Counts, Quarantine, In-Transit Transfers, and Backorders — explained next.",
      ],
    },
    {
      heading: "Inventory → Cycle Counts",
      screenshot: "admin-inventory-counts.png",
      body: "A cycle count is a physical stock check — walking the floor or warehouse and counting what's really there, then comparing it to what the system thinks you have. This catches mistakes before they become a bigger problem.",
      bullets: [
        "Click 'New Count', choose a location, then search for and add the Product IDs you want to count. The system shows what it currently expects for each.",
        "Walk the floor, counting each item, and type the real counted number into each line.",
        "Click 'Submit for Approval' once you've counted everything — this does not change stock numbers yet, it just records what you counted.",
        "A manager then reviews the count and either Approves it (which applies any corrections needed) or Rejects it (sending it back to be re-counted, with a reason noted).",
      ],
    },
    {
      heading: "Inventory → Quarantine",
      screenshot: "admin-inventory-quarantine.png",
      body: "Quarantine holds stock that can't be sold as-is — usually items returned by a customer in damaged or uncertain condition. Nothing leaves quarantine automatically; a manager always decides what happens to it next.",
      bullets: [
        "See every item sitting in quarantine: what it is, how much, where, its condition, and which return it came from.",
        "A manager can Resolve each item by choosing one of four outcomes: send it back to the supplier, mark it for repair, approve it for a clearance sale at a reduced price, or write it off as a loss.",
      ],
    },
    {
      heading: "Inventory → In-Transit Transfers",
      screenshot: "admin-inventory-transfers.png",
      body: "When stock is moved between locations, it's briefly 'in transit' — no longer available where it left from, and not yet available where it's going. This page tracks those in-progress moves.",
      bullets: [
        "The 'In Transit' tab shows transfers that haven't arrived yet. Click 'Mark Received' once the stock physically arrives, to make it available at the new location.",
        "Click 'Cancel' if a transfer never actually happened, to return the stock to where it started.",
        "The 'Completed' tab shows the history of finished transfers.",
      ],
    },
    {
      heading: "Inventory → Backorders",
      screenshot: "admin-inventory-backorders.png",
      body: "Sometimes a customer's order is confirmed even though an item isn't fully in stock yet — the system quietly keeps track of what's still owed. This page is where staff can see that, even though the customer's own order looks completely normal to them.",
      bullets: [
        "See every order still waiting on stock: what's owed, how much, and which order it belongs to.",
        "These clear automatically once the matching purchase order is received — you don't need to do anything for them to resolve.",
        "If an order is canceled for another reason, you can Cancel its backorder entry here so it stops waiting.",
      ],
    },
    {
      heading: "Purchase Orders",
      screenshot: "admin-purchasing.png",
      body: "A Purchase Order (PO) is a formal order you send to a supplier for more stock. POs move through a clear approval process so nothing is sent to a vendor without a manager signing off.",
      bullets: [
        "See all your purchase orders, split into Active and Completed tabs.",
        "Click 'Create New PO' to start one: pick a supplier, pick a delivery location, add notes, and list what you want to order with quantities and cost.",
        "Once ready, click 'Submit for Approval'.",
        "A manager reviews it and either Approves & Sends to Vendor, or sends it back to Draft for changes.",
        "Once the supplier ships it, staff use 'Receive Stock' on the order to record what actually arrived.",
        "You can download a PDF copy of any approved PO to send or print.",
      ],
    },
    {
      heading: "Receiving Stock Against a Purchase Order",
      body: "When a delivery truck arrives, open the matching Purchase Order and click 'Receive Stock'. This is where what you ordered gets checked against what you actually received.",
      bullets: [
        "For each item on the order, enter how many were accepted in good condition.",
        "Enter how many (if any) arrived damaged — these go straight to Quarantine instead of sellable stock.",
        "If a delivery is short, leave a note explaining the shortfall for next time.",
        "If the wrong Product ID shows up in a box, there's a field to record what actually arrived.",
        "If more arrived than you ordered, a manager can tick 'approve excess' to accept it anyway.",
        "You can attach photos if there's a damage or discrepancy to document.",
        "Every past delivery against this PO is listed further down the page, so you can see the full receiving history.",
      ],
    },
    {
      heading: "Messages",
      screenshot: "admin-messages.png",
      body: "Every message a customer sends through the website's Contact page lands here. This is also where customer return requests first arrive, before they're actioned in person at the store.",
      bullets: [
        "Unread and important messages are shown first.",
        "Click a message to read it and automatically mark it as read.",
        "Mark a message Important to keep it visible, Archive it once it's handled, or Delete it.",
        "If a message is a return request, it will show the order details the customer provided.",
      ],
    },
    {
      heading: "Suppliers",
      screenshot: "admin-suppliers.png",
      body: "This is your list of vendors — the companies you order stock from. Keeping this accurate makes creating Purchase Orders faster and more reliable.",
      bullets: [
        "See every supplier's name, contact person, email, and phone number.",
        "Click 'New Supplier' to add one.",
        "Toggle a supplier Active/Deactive — deactivated suppliers are kept for history but won't clutter supplier pickers elsewhere.",
      ],
    },
    {
      heading: "Orders",
      screenshot: "admin-orders.png",
      body: "Every sale the business makes — whether rung up in-store or placed on the website — shows up here as one Order.",
      bullets: [
        "Switch between All, POS (in-store), and Online using the tabs.",
        "Filter by status (Ordered/Processing/Ready/Completed/Canceled) or by payment (Paid/Unpaid).",
        "Search by order number, customer name, or email.",
        "Click an order to see its full detail: items, pricing, customer, fulfillment info, payments, refunds, and a history of status changes.",
        "You can change an order's status directly from the list or from its detail page as it moves through fulfillment.",
        "If an order is still waiting on backordered stock, you'll see a staff-only note on its detail page — this is never shown to the customer.",
      ],
    },
    {
      heading: "Payments",
      screenshot: "admin-payments.png",
      body: "This page is where all money movement in the business is tracked — what's been collected, what's still owed, and what's been refunded.",
      bullets: [
        "See totals for today and this month: money collected, outstanding balances, deposits, refunds, and failed transactions.",
        "See revenue broken down by how it was paid — online card, in-store card, cash, or bank transfer.",
        "Filter the transaction list by method, status, or source, by month, or search by order number/email.",
        "Click View on any transaction for full detail, including the order's complete refund history.",
      ],
    },
    {
      heading: "Deliveries",
      screenshot: "admin-deliveries.png",
      body: "This page is reserved for a future feature that will let staff schedule and track deliveries. It isn't active yet — once delivery pricing and scheduling rules are finalized, this page will come to life.",
      bullets: [],
    },
    {
      heading: "Registers",
      screenshot: "admin-registers.png",
      body: "This page helps managers oversee the cash registers used in the POS app — approving a register that got stuck open, and reviewing the history of every shift.",
      bullets: [
        "If a cashier's shift wasn't closed out properly (e.g. they forgot, or their device had an issue), the register stays locked until a manager Approves or Denies a reopen request here.",
        "Approving requires counting the cash drawer, same as a normal close-out.",
        "Below that, see the full history of every register session: who opened it, when it closed, and whether the cash counted matched what was expected (Balanced, Over, or Short).",
        "Expand any session to see every cash movement and every item sold during that shift.",
      ],
    },
    {
      heading: "Reports",
      screenshot: "admin-reports.png",
      body: "Reports pulls together sales, stock, and staff performance into one place, so you can see how the business is doing over a chosen day or month.",
      bullets: [
        "An alerts strip at the top always shows items low on stock, purchase orders due or overdue, and pending return requests — click any alert to jump straight to it.",
        "Switch between Day and Month view using the toggle, and pick the exact date or month you want.",
        "The Payments tab shows sales, order counts, new customers, purchasing spend, and (for authorized staff) profit margin.",
        "The Products tab shows your best-selling and best-reviewed products.",
        "The Orders tab shows order volumes by stage and a 30-day sales trend chart.",
        "The PO tab shows which purchase orders are due soon or overdue, and a breakdown of orders in the selected range.",
        "The Performance tab ranks salespeople and managers by how much revenue they've been credited with.",
      ],
    },
    {
      heading: "Advertisement",
      screenshot: "admin-advertisement.png",
      body: "Use this page to send a marketing email to your customers — a sale announcement, a new arrival, or any update worth sharing.",
      bullets: [
        "Write your subject and message, with basic formatting (bold, italic, bullet points, emoji) and an optional image.",
        "Choose who receives it from a searchable list of customers and newsletter subscribers — you can select everyone or hand-pick recipients, up to 200 at a time.",
        "Click 'Send' to start sending — a progress banner shows how many have gone out and whether any failed.",
        "A history of every past send is kept below, including a detailed look at who received it and whether it was delivered.",
      ],
    },
    {
      heading: "Users",
      screenshot: "admin-users.png",
      body: "This page has two tabs: Staff accounts (people who work for the store) and Customers (people who shop with you, in person or online).",
      bullets: [
        "Staff tab — see every staff account, their roles, and whether they're active. Click 'New User' to create an account (you'll set their name, email, a starting password you share with them directly, and their role). Click 'Manage' on any account to change their roles, set or reset their POS discount PIN, reset their password, deactivate them, or permanently delete their account (only possible if they have no sales credited to them).",
        "Customers tab — see every customer who's ever shopped with you, online or in-store, with their order count and total spend. Only accounts with a real website login can be deleted; guest and walk-in records stay as part of order history.",
        "Clicking into a staff member's name shows what they've sold and, for managers, what discounts they've approved using their PIN.",
      ],
    },
    {
      heading: "Settings",
      screenshot: "admin-settings.png",
      body: "A simple personal settings page — right now, this is where you change your own password.",
      bullets: [
        "Enter your current password, then your new password twice to confirm, and save.",
        "Your new password must be at least 8 characters and different from your old one.",
      ],
    },
    {
      heading: "Guide",
      screenshot: "admin-guide.png",
      body: "This page — Guide — is where you're reading this manual from. It also has the matching manual for the POS app, in case you (or a cashier you're training) ever need it.",
      bullets: [
        "Download the Admin Dashboard manual (this document) as a PDF.",
        "Download the POS app manual as a separate PDF, for anyone using the in-store checkout system.",
      ],
    },
  ],
};

const POS_MANUAL = {
  title: "Big Ed's Sofas & Beds",
  subtitle: "POS (Point of Sale) — Cashier User Manual",
  badgeLabel: "POS USER MANUAL",
  intro:
    "This guide explains how to use the in-store checkout system (POS) — ringing up sales, taking payments, handling returns, and opening/closing the cash register. It's written for anyone working the register, with no assumptions about prior experience. Read it once fully, then keep it nearby while you're learning the ropes.",
  sections: [
    {
      heading: "Signing In",
      body: "When you open the POS app on the register's device, you'll see a sign-in screen. Use the email and password given to you by a manager.",
      bullets: [
        "Type your email and password, then click Sign In.",
        "Click the eye icon to show or hide your password while typing.",
        "If you see a message saying you're not authorized to sell, ask a manager — your account needs the right permission turned on.",
      ],
    },
    {
      heading: "Opening Your Register",
      screenshot: "pos-open-register.png",
      body: "Before you can ring up any sale, you need to open a register for your shift. This is how the system knows which drawer you're working from and keeps an accurate cash count for the day.",
      bullets: [
        "Count the cash already in the drawer before you start.",
        "Choose your register from the dropdown list, type in the starting cash amount, and click 'Open register'.",
        "If a register shows as already open or pending approval, you can't just open it again — click 'Request reopen approval' instead. This sends a request to a manager, and your screen will update automatically once they respond.",
        "If no registers appear in the list at all, ask a manager to set one up in the Admin Dashboard first.",
      ],
    },
    {
      heading: "The Top Bar",
      body: "Once you're signed in and your register is open, a bar across the top of the screen stays visible at all times, showing your status and a few quick actions.",
      bullets: [
        "See your register name and that it's marked 'Open', plus your own name.",
        "Click 'Pending Balance' to collect money still owed on an earlier sale (like a deposit).",
        "Click 'Returns' to start a return or exchange.",
        "Click 'Sign out' when you're done — if your register is still open, you'll be asked to close it first.",
      ],
    },
    {
      heading: "Ringing Up a Sale — Finding Products",
      screenshot: "pos-checkout-search.png",
      body: "The main screen is split into a product search area and a cart. This is where you spend most of your time at the register.",
      bullets: [
        "Type a product name or Product ID into the search box, or scan a barcode — matching products appear as you type.",
        "Each result shows a photo, name, Product ID, how many are available at each location, and the price.",
        "Click 'Add' next to an item to put it in the cart. If it says 'Out of stock', it can't be added.",
        "If you scan or type an exact Product ID and press Enter, it's added to the cart automatically — no need to click Add.",
      ],
    },
    {
      heading: "Adding a Customer",
      body: "Every sale needs a customer attached before you can take payment — this keeps a proper record and lets the store follow up if needed (like warranty or delivery).",
      bullets: [
        "Click 'Find customer' to search for someone who's bought from you before, by name, phone, or email.",
        "Click 'New customer' to add someone new — you'll need their first name, last name, and phone number at minimum.",
        "Once a customer is attached, you'll see their name and phone number on screen. Click the X to remove them and pick someone else.",
      ],
    },
    {
      heading: "Crediting the Sale ('Sold by')",
      body: "If your store tracks which staff member made a sale (for commission or performance tracking), you'll enter that here using the salesperson's Employee ID — not their name.",
      bullets: [
        "Type the Employee ID of the person who should be credited with the sale.",
        "The system will confirm the match with a green checkmark, or show a list if more than one person matches what you typed.",
        "If two people should split credit for the sale, you can add a second person and set what percentage each gets (must add up to 100%).",
      ],
    },
    {
      heading: "Delivery Address (optional)",
      body: "If the customer needs delivery, or you just want billing details on the receipt, this section lets you capture an address.",
      bullets: [
        "Fill in the billing address if needed.",
        "Tick 'Delivery address same as billing' if they match, or fill in a separate delivery address if not.",
      ],
    },
    {
      heading: "The Cart",
      screenshot: "pos-cart.png",
      body: "This shows everything the customer is buying, and is where you finish the sale.",
      bullets: [
        "Use the + and − buttons to change the quantity of any item (you can't go above how much is actually in stock).",
        "Click the remove button to take an item out of the cart entirely.",
        "If the customer mentioned a delivery date, you can note it here.",
        "Once everything's in the cart and a customer is attached, click 'Take payment' to continue.",
        "On a phone or tablet, the cart appears as a bar at the bottom of the screen — tap it to expand.",
      ],
    },
    {
      heading: "Taking Payment",
      body: "This is where you apply any discount and actually collect the customer's money.",
      bullets: [
        "To apply a discount, choose percent or dollar amount, type the amount, and give a short reason.",
        "Discounts over 10% need a manager or admin's approval PIN — ask them to type it in on the screen.",
        "Choose how the customer is paying: Cash, Card (sends the payment to the card terminal), or Deposit (a partial payment, with the rest collected later).",
        "For Cash or Deposit, you can add more than one payment entry if they're splitting payment (e.g. part cash, part another cash payment) — if they hand over more cash than the total, the screen tells you exactly how much change to give back.",
        "Card payments go straight to the physical card terminal — follow the on-screen prompt and have the customer tap, insert, or swipe there.",
        "Click 'Confirm payment' (or 'Send to terminal' for card) to finish. You can't confirm until everything required is filled in correctly.",
      ],
    },
    {
      heading: "After Payment — The Receipt",
      body: "Once payment goes through, you'll see a 'Sale complete' summary.",
      bullets: [
        "Check the total paid, items purchased, and (if relevant) any change due or balance still owed.",
        "Click 'Print receipt' to print a copy for the customer.",
        "Click 'New sale' to clear the screen and start the next customer.",
        "If a balance is still owed (like on a deposit sale), you'll collect the rest later using 'Pending Balance' in the top bar.",
      ],
    },
    {
      heading: "Collecting a Pending Balance",
      body: "If a customer paid a deposit earlier and is now back to pay the rest, use this instead of ringing up a new sale.",
      bullets: [
        "Click 'Pending Balance' in the top bar.",
        "Search for their order by order number, receipt number, or phone number.",
        "Enter their payment (cash or deposit) covering some or all of what's still owed, and click 'Collect payment'.",
        "You'll get the same receipt screen as a normal sale once it's done.",
      ],
    },
    {
      heading: "Returns & Exchanges",
      screenshot: "pos-returns.png",
      body: "Use this when a customer wants to return an item, swap it for something else, or both. Click 'Returns' in the top bar to start.",
      bullets: [
        "Step 1: Find the customer's original order by receipt number, order number, or phone.",
        "Step 2: Select which item(s) are being returned, how many, and describe the condition (Sellable, Damaged, Quarantined, or Requires inspection) and the reason.",
        "Step 3 (optional): If it's an exchange, search for and add the replacement item(s) the customer wants instead — or skip this for a plain return.",
        "Step 4: Settle the money — refund in cash or as store credit, or if there's a balance still owed on an exchange, collect it the same way you would at checkout.",
        "Step 5: Print a receipt confirming the return/exchange, and click Done.",
      ],
    },
    {
      heading: "Closing Your Register",
      body: "At the end of your shift (or if you're signing out), you'll need to close your register. This records exactly how much cash is in the drawer and compares it to what the system expects.",
      bullets: [
        "Count the cash in your drawer carefully.",
        "Open 'Close out register' from the cart screen, or sign out and you'll be prompted automatically.",
        "Type in the counted total, add any notes if something's unusual, and click 'Close register'.",
        "You'll see whether the drawer was Balanced or had a Discrepancy (over or short) — this is normal to see occasionally, just make sure your counting was accurate.",
        "Click Done to finish — this also completes your sign-out if that's why you opened it.",
      ],
    },
  ],
};

// --- PDF rendering -------------------------------------------------------

// Printed at the bottom of every page (cover included) — kept small and
// muted so the store's own branding stays the visually dominant element;
// this is a technology-partner credit line, not a second logo treatment.
function drawFooter(doc) {
  const y = doc.page.height - doc.page.margins.bottom + 18;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const savedX = doc.x;
  const savedY = doc.y;
  doc
    .fontSize(7.5)
    .font("Helvetica")
    .fillColor(MUTED)
    .text(FOOTER_TEXT, doc.page.margins.left, y, { width, height: 20, align: "center", lineBreak: false });
  // .text() moves doc.x/doc.y to just past what it drew — restore them so
  // drawing the footer never perturbs the caller's own layout position
  // (and can't itself trigger pdfkit's auto page-break-on-overflow logic,
  // which would re-fire this same pageAdded listener and recurse forever).
  doc.x = savedX;
  doc.y = savedY;
}

// Fits an image to a max width/height box without distorting its aspect
// ratio, returning the draw size so callers can also reserve vertical space.
function fitImage(doc, imagePath, maxWidth, maxHeight) {
  const img = doc.openImage(imagePath);
  const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
  return { width: img.width * scale, height: img.height * scale };
}

function renderManual(manual, outputPath) {
  const doc = new PDFDocument({ size: "LETTER", margin: 54 });
  const stream = fs.createWriteStream(outputPath);
  doc.pipe(stream);
  doc.on("pageAdded", () => drawFooter(doc));

  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // --- Cover: dark co-branded card, matching the approved Echo5 mockup ---
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(ECHO5_COVER_BG);

  // "Software & technology partner" label + Echo5 logo, top-left — subtle,
  // credits the build without competing with the store's own branding below.
  doc
    .fontSize(8)
    .font("Helvetica-Bold")
    .fillColor("#8d97ad")
    .text("SOFTWARE & TECHNOLOGY PARTNER", doc.page.margins.left, doc.page.margins.top, {
      characterSpacing: 0.6,
    });
  const logoSize = fitImage(doc, ECHO5_LOGO, 90, 44);
  doc.image(ECHO5_LOGO, doc.page.margins.left, doc.page.margins.top + 16, logoSize);

  // Manual-type badge, top-right (e.g. "POS USER MANUAL" / "ADMIN USER MANUAL").
  const badgeText = manual.badgeLabel || "USER MANUAL";
  doc.fontSize(9).font("Helvetica-Bold");
  const badgeTextWidth = doc.widthOfString(badgeText);
  const badgePadX = 10;
  const badgeWidth = badgeTextWidth + badgePadX * 2;
  const badgeX = doc.page.width - doc.page.margins.right - badgeWidth;
  const badgeY = doc.page.margins.top;
  doc.roundedRect(badgeX, badgeY, badgeWidth, 20, 10).fill("#1d3b2a");
  doc.fillColor("#4ade80").text(badgeText, badgeX + badgePadX, badgeY + 5.5);

  doc
    .moveTo(doc.page.margins.left, doc.page.margins.top + 90)
    .lineTo(doc.page.width - doc.page.margins.right, doc.page.margins.top + 90)
    .strokeColor("#243049")
    .lineWidth(1)
    .stroke();

  // Centered title block.
  const titleBlockY = doc.page.height / 2 - 90;
  doc
    .fontSize(13)
    .font("Helvetica-Bold")
    .fillColor("#e2b93b")
    .text(manual.title.toUpperCase(), doc.page.margins.left, titleBlockY, { align: "center", width: contentWidth });
  doc.moveDown(0.8);
  const [manualKind, manualAudience] = manual.subtitle.split("—").map((s) => s.trim());
  doc
    .fontSize(24)
    .font("Helvetica-Bold")
    .fillColor("#ffffff")
    .text(manualKind, { align: "center", width: contentWidth });
  if (manualAudience) {
    doc.moveDown(0.3);
    doc
      .fontSize(13)
      .font("Helvetica")
      .fillColor("#9aa4bb")
      .text(manualAudience, { align: "center", width: contentWidth });
  }

  doc
    .moveTo(doc.page.margins.left, doc.page.height / 2 + 70)
    .lineTo(doc.page.width - doc.page.margins.right, doc.page.height / 2 + 70)
    .strokeColor("#243049")
    .lineWidth(1)
    .stroke();

  // Support box, bottom of the cover.
  const boxY = doc.page.height - doc.page.margins.bottom - 150;
  const boxHeight = 110;
  doc.roundedRect(doc.page.margins.left, boxY, contentWidth, boxHeight, 10).fill("#141d33");
  doc
    .fontSize(12)
    .font("Helvetica-Bold")
    .fillColor("#ffffff")
    .text("Need Help?", doc.page.margins.left + 20, boxY + 18);
  doc
    .fontSize(10)
    .font("Helvetica")
    .fillColor("#9aa4bb")
    .text("For technical support, contact our support team:", doc.page.margins.left + 20, boxY + 40);
  doc
    .fontSize(11)
    .font("Helvetica-Bold")
    .fillColor("#ffffff")
    .text(ECHO5_SUPPORT_EMAIL, doc.page.margins.left + 20, boxY + 60);
  doc
    .fontSize(9)
    .font("Helvetica")
    .fillColor("#6b7694")
    .text("Powered by Echo5", doc.page.margins.left + 20, boxY + boxHeight - 24);

  drawFooter(doc);

  // --- Section pages -------------------------------------------------
  for (const section of manual.sections) {
    doc.addPage();
    doc.fontSize(18).font("Helvetica-Bold").fillColor(BRAND_RED).text(section.heading);
    doc.moveDown(0.3);
    doc
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .strokeColor(RULE)
      .lineWidth(1)
      .stroke();
    doc.moveDown(0.8);

    if (section.body) {
      doc.fontSize(11).font("Helvetica").fillColor(INK).text(section.body, { width: contentWidth });
      doc.moveDown(0.8);
    }

    if (section.bullets.length > 0) {
      doc.fontSize(11).font("Helvetica-Bold").fillColor(INK).text("What you can do here:");
      doc.moveDown(0.3);
      doc.font("Helvetica");
      for (const bullet of section.bullets) {
        doc.fontSize(10.5).fillColor(INK).text(`•  ${bullet}`, {
          width: contentWidth - 10,
          indent: 10,
        });
        doc.moveDown(0.35);
      }
    }

    if (section.screenshot) {
      const imagePath = path.join(SCREENSHOT_DIR, section.screenshot);
      if (fs.existsSync(imagePath)) {
        let maxImgHeight = doc.page.height - doc.page.margins.bottom - 40 - doc.y;
        if (maxImgHeight < 180) {
          doc.addPage();
          maxImgHeight = doc.page.height - doc.page.margins.bottom - 40 - doc.y;
        }
        const size = fitImage(doc, imagePath, contentWidth, maxImgHeight);
        doc.moveDown(0.5);
        doc
          .rect(doc.x, doc.y, size.width, size.height)
          .strokeColor(RULE)
          .lineWidth(1)
          .stroke();
        doc.image(imagePath, doc.x, doc.y, size);
      }
    }
  }

  doc.end();
  return new Promise((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
  });
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  await renderManual(ADMIN_MANUAL, path.join(OUTPUT_DIR, "admin-user-manual.pdf"));
  await renderManual(POS_MANUAL, path.join(OUTPUT_DIR, "pos-user-manual.pdf"));
  console.log(`Generated manuals in ${OUTPUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
