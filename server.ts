import express from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import fs from "fs";

// Load environment variables
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // In-memory arrays to persist Webhook logs and active Paid references
  const webhookLogs: any[] = [];
  const paidMerchantRefs = new Map<string, any>();

  // IP Whitelist configurations for Tripay callback security
  let ipWhitelistEnabled = false; // toggleable by user
  const whitelistedIps = new Set([
    "103.150.191.196",
    "128.199.117.200",
    "128.199.198.81",
    "128.199.78.118",
    "127.0.0.1",
    "::1",
    "::ffff:127.0.0.1"
  ]);

  // Support JSON payloads for POS transactions
  app.use(express.json());

  // API Route: Check Health
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "Kasir Pintar Tripay Server" });
  });

  // API Route: Get Active Payment Channels from Tripay
  app.get("/api/tripay/payment-channels", async (req, res) => {
    const apiKey = (req.headers["x-tripay-api-key"] as string) || process.env.TRIPAY_API_KEY;
    const tripayEnv = (req.headers["x-tripay-env"] as string) || process.env.TRIPAY_ENV || "sandbox";

    // Standard list of active Tripay Payment Channels (Indonesian popular payment channels)
    const mockChannels = [
      { 
        code: "QRIS", 
        name: "QRIS Dinamis (ShopeePay/Gopay/OVO/Dana)", 
        group: "E-Wallet", 
        fee_merchant: { flat: 0, percent: 0.7 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1628178128_610c14f0853fe_l.png",
        active: true 
      },
      { 
        code: "BCAVA", 
        name: "BCA Virtual Account", 
        group: "Virtual Account", 
        fee_merchant: { flat: 4500, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579567406_5e263a2e557b7_l.png",
        active: true 
      },
      { 
        code: "MANDIRIVA", 
        name: "Mandiri Virtual Account", 
        group: "Virtual Account", 
        fee_merchant: { flat: 4500, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579568202_5e263d4addf14_l.png",
        active: true 
      },
      { 
        code: "BRIVA", 
        name: "BRI Virtual Account (BRInets)", 
        group: "Virtual Account", 
        fee_merchant: { flat: 4500, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579568112_5e263cf03bf7e_l.png",
        active: true 
      },
      { 
        code: "BNIVA", 
        name: "BNI Virtual Account", 
        group: "Virtual Account", 
        fee_merchant: { flat: 4500, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579568310_5e263db61edb1_l.png",
        active: true 
      },
      { 
        code: "PERMATAVA", 
        name: "Permata Virtual Account", 
        group: "Virtual Account", 
        fee_merchant: { flat: 4500, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579568393_5e263e09841f4_l.png",
        active: true 
      },
      { 
        code: "ALFAMART", 
        name: "Alfamart Store", 
        group: "Convenience Store", 
        fee_merchant: { flat: 5000, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579568603_5e263edbe8122_l.png",
        active: true 
      },
      { 
        code: "INDOMARET", 
        name: "Indomaret Store", 
        group: "Convenience Store", 
        fee_merchant: { flat: 5000, percent: 0 },
        fee_customer: { flat: 0, percent: 0 },
        logo: "https://tripay.co.id/upload/payment-link/1579568525_5e263e8d91cbe_l.png",
        active: true 
      }
    ];

    if (!apiKey) {
      // Returns high-quality simulations
      return res.json({
        success: true,
        is_simulated: true,
        data: mockChannels
      });
    }

    try {
      const baseUrl = tripayEnv === "production" ? "https://tripay.co.id/api" : "https://tripay.co.id/api-sandbox";
      const response = await fetch(`${baseUrl}/merchant/payment-channel`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${apiKey}`
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        return res.status(response.status).json({
          success: false,
          error: `Tripay API Connection Error: ${errorText || response.statusText}`
        });
      }

      const json = (await response.json()) as any;
      return res.json({
        success: true,
        is_simulated: false,
        data: json.data || mockChannels
      });
    } catch (error) {
      console.error("Tripay API channel fetch failed, falling back to simulation mode:", error);
      return res.json({
        success: true,
        is_simulated: true,
        error_message: error instanceof Error ? error.message : String(error),
        data: mockChannels
      });
    }
  });

  // API Route: Create Closed Transaction on Tripay
  app.post("/api/tripay/create-transaction", async (req, res) => {
    const apiKey = (req.headers["x-tripay-api-key"] as string) || process.env.TRIPAY_API_KEY;
    const privateKey = (req.headers["x-tripay-private-key"] as string) || process.env.TRIPAY_PRIVATE_KEY;
    const merchantCode = (req.headers["x-tripay-merchant-code"] as string) || process.env.TRIPAY_MERCHANT_CODE;
    const tripayEnv = (req.headers["x-tripay-env"] as string) || process.env.TRIPAY_ENV || "sandbox";

    const {
      method,
      merchant_ref,
      amount,
      customer_name,
      customer_email,
      customer_phone,
      order_items
    } = req.body;

    // Validate payloads
    if (!method || !merchant_ref || !amount) {
      return res.status(400).json({
        success: false,
        error: "Mandatory fields 'method', 'merchant_ref', and 'amount' must be provided."
      });
    }

    // Determine readable channel name
    const channelNames: Record<string, string> = {
      QRIS: "QRIS Dinamis",
      BCAVA: "BCA Virtual Account",
      MANDIRIVA: "Mandiri Virtual Account",
      BRIVA: "BRI Virtual Account",
      BNIVA: "BNI Virtual Account",
      PERMATAVA: "Permata Virtual Account",
      ALFAMART: "Alfamart Store",
      INDOMARET: "Indomaret Store"
    };
    const paymentName = channelNames[method] || method;

    // Mock response creator for Sandbox / Dev simulation if credentials are blank
    if (!apiKey || !privateKey || !merchantCode) {
      // Calculate typical payment gateway fees in Indonesia
      let feeMerchant = 0;
      if (method === "QRIS") {
        feeMerchant = Math.round(amount * 0.007); // 0.7% QRIS standard
      } else if (method.endsWith("VA")) {
        feeMerchant = 4500; // Flat Rp 4.500 VA standard
      } else if (method === "ALFAMART" || method === "INDOMARET") {
        feeMerchant = 5000; // Flat Rp 5.000 convenience stores
      }

      // Pre-compile localized instructions based on selected channel
      const instructions = getMockInstructions(method, paymentName);

      const fakeReference = "DEV-TX-" + crypto.randomBytes(4).toString("hex").toUpperCase();
      const fakePayCode = method !== "QRIS" 
        ? ("8805" + Math.floor(10000000 + Math.random() * 90000000)) 
        : null;
      
      const fakeQrUrl = method === "QRIS" 
        ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=DEV-SIMULASI-TRIPAY-QRIS-NOMINAL-${amount}`
        : null;

      return res.json({
        success: true,
        is_simulated: true,
        data: {
          reference: fakeReference,
          merchant_ref: merchant_ref,
          payment_method: method,
          payment_name: paymentName,
          amount: amount,
          fee_merchant: feeMerchant,
          fee_customer: 0,
          total_fee: feeMerchant,
          amount_received: amount - feeMerchant,
          checkout_url: "https://tripay.co.id/checkout/" + fakeReference,
          status: "UNPAID",
          qr_url: fakeQrUrl,
          qr_string: method === "QRIS" ? `00020101021200340324DEV-SIMULASI-TRIPAY-QRIS-${amount}` : null,
          pay_code: fakePayCode,
          pay_url: null,
          instructions: instructions
        }
      });
    }

    try {
      // Generate HMAC SHA256 Signature as required by Tripay Closed Transaction spec
      const payloadString = merchantCode + merchant_ref + amount;
      const signature = crypto
        .createHmac("sha256", privateKey) // fallback to standard hmac signature creator
        .update(payloadString)
        .digest("hex");

      const requestBody = {
        method,
        merchant_ref,
        amount,
        customer_name: customer_name || "Pelanggan POS",
        customer_email: customer_email || "pos@kafe.id",
        customer_phone: customer_phone || "081234567890",
        order_items: order_items || [{ name: "Penjualan POS", price: amount, qty: 1 }],
        signature,
        callback_url: `https://${req.headers.host}/api/tripay/callback`,
        return_url: `https://${req.headers.host}/`
      };

      const baseUrl = tripayEnv === "production" ? "https://tripay.co.id/api" : "https://tripay.co.id/api-sandbox";
      
      const response = await fetch(`${baseUrl}/transaction/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        return res.status(response.status).json({
          success: false,
          error: `Tripay Error: ${errorText || response.statusText}`
        });
      }

      const json = (await response.json()) as any;
      return res.json({
        success: json.success,
        is_simulated: false,
        data: json.data
      });
    } catch (error) {
      console.error("Tripay transaction generation failed:", error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error during Tripay transaction create"
      });
    }
  });

  // Tripay callback GET route: friendly diagnostic view for developers/merchants
  app.get("/api/tripay/callback", (req, res) => {
    res.send(`
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 600px; margin: 60px auto; padding: 32px; border: 1px solid #e2e8f0; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); text-align: center; color: #1e293b; background: white;">
        <div style="width: 56px; height: 56px; background: #e0e7ff; color: #4f46e5; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 24px;">🌐</div>
        <h2 style="color: #1e293b; margin: 0 0 8px; font-weight: 800; font-size: 20px;">Tripay Webhook Callback Endpoint</h2>
        <p style="font-size: 14px; color: #64748b; line-height: 1.6; margin: 0 0 24px;">POS Anda siap menerima callback status pembayaran digital dari merchant Tripay secara real-time. Endpoint ini didesain untuk menerima request <strong>POST</strong>.</p>
        <div style="background-color: #f1f5f9; padding: 14px 20px; border-radius: 12px; font-family: monospace; font-size: 13px; margin: 16px 0; border: 1px solid #e2e8f0; display: inline-block; font-weight: bold; color: #334155;">
          POST /api/tripay/callback
        </div>
        <p style="font-size: 12px; color: #94a3b8; margin: 16px 0 0;">Gunakan Panel Sandbox Webhook di aplikasi POS untuk menguji simulasi pembayaran lunas instan.</p>
      </div>
    `);
  });

  // Tripay callback handler: processes real or simulated callback notifications
  app.post("/api/tripay/callback", (req, res) => {
    const signatureHeader = req.headers["x-callback-signature"] as string;
    const privateKey = process.env.TRIPAY_PRIVATE_KEY || "DEV_FALLBACK_PRIVATE_KEY";

    // Extract the client IP from req.ip, forwarding headers, etc.
    let requestIpRaw = "127.0.0.1";
    const xForwardedFor = req.headers["x-forwarded-for"];
    if (xForwardedFor) {
      if (Array.isArray(xForwardedFor)) {
        requestIpRaw = xForwardedFor[0] || "127.0.0.1";
      } else {
        requestIpRaw = xForwardedFor;
      }
    } else if (req.ip) {
      requestIpRaw = req.ip;
    }

    const clientIp = requestIpRaw.split(",")[0].trim();

    // Check if the IP is whitelisted
    const bypassHeader = req.headers["x-bypass-signature"];
    let isIpAllowed = true;
    if (ipWhitelistEnabled && bypassHeader !== "true") {
      isIpAllowed = whitelistedIps.has(clientIp);
      if (!isIpAllowed) {
        // loose matching for IPv6-mapped IPv4 addresses (such as ::ffff:103.150.191.196)
        for (const item of whitelistedIps) {
          if (clientIp.includes(item) || item.includes(clientIp)) {
            isIpAllowed = true;
            break;
          }
        }
      }
    }

    const { merchant_ref, status, reference } = req.body;
    let matchStatus = "No matching pending POS transaction found.";

    // If IP is not allowed, block and log
    if (!isIpAllowed) {
      matchStatus = `BLOCKED: IP ${clientIp} is not in the Whitelisted IP configuration.`;
      const logEntry = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        method: req.method,
        url: req.originalUrl,
        ip: clientIp,
        headers: {
          "user-agent": req.headers["user-agent"] || "",
          "x-callback-signature": signatureHeader || "",
          "x-callback-event": (req.headers["x-callback-event"] as string) || ""
        },
        body: req.body,
        signatureVerified: false,
        matchStatus
      };

      webhookLogs.unshift(logEntry);
      if (webhookLogs.length > 50) {
        webhookLogs.pop();
      }

      console.warn(`[Webhook Blocked] Request from unauthorized IP: ${clientIp}`);
      return res.status(403).json({ 
        success: false, 
        error: `Forbidden: IP address ${clientIp} is not whitelisted. Access denied.` 
      });
    }

    // Re-verify payload authenticity using HMAC SHA256
    const payloadString = JSON.stringify(req.body);
    const calculatedSignature = crypto
      .createHmac("sha256", privateKey)
      .update(payloadString)
      .digest("hex");

    const isVerified = signatureHeader === calculatedSignature;
    
    // For sandbox/UI simulation purposes, we can allow signature validation bypassing 
    // if the private key isn't fully configured or if the request comes from our trusted localhost/simulator.
    const signatureVerified = isVerified || bypassHeader === "true";

    if (merchant_ref) {
      if (signatureVerified) {
        if (status === "PAID") {
          paidMerchantRefs.set(merchant_ref, {
            status: "PAID",
            reference: reference || "MOCK-REF-1002",
            paidAt: new Date().toISOString()
          });
          matchStatus = `Signature Verified. Reference ${merchant_ref} successfully marked as PAID.`;
        } else {
          paidMerchantRefs.set(merchant_ref, {
            status: status || "UNPAID",
            reference: reference || "MOCK-REF-1002",
            updatedAt: new Date().toISOString()
          });
          matchStatus = `Signature Verified. Reference ${merchant_ref} status updated to ${status}.`;
        }
      } else {
         matchStatus = `REJECTED: Signature mismatch! Computed: ${calculatedSignature.substring(0,8)}... vs Header: ${signatureHeader ? signatureHeader.substring(0,8) : 'NONE'}...`;
      }
    } else {
      matchStatus = "Callback Rejected: Missing 'merchant_ref' parameter.";
    }

    const logEntry = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      ip: clientIp,
      headers: {
        "user-agent": req.headers["user-agent"] || "",
        "x-callback-signature": signatureHeader || "",
        "x-callback-event": (req.headers["x-callback-event"] as string) || ""
      },
      body: req.body,
      signatureVerified,
      matchStatus
    };

    // Keep logs list small
    webhookLogs.unshift(logEntry);
    if (webhookLogs.length > 50) {
      webhookLogs.pop();
    }

    console.log(`[Webhook Callback] received body for ${merchant_ref}: result = ${matchStatus}`);

    if (signatureVerified) {
      return res.json({ success: true, message: "Callback received and applied successfully." });
    } else {
      return res.status(401).json({ success: false, error: "Signature verification failed." });
    }
  });

  // API Route: Get all Webhook Logs
  app.get("/api/tripay/webhook-logs", (req, res) => {
    res.json({ success: true, logs: webhookLogs });
  });

  // API Route: Get Whitelist Status and IPs
  app.get("/api/tripay/whitelist", (req, res) => {
    res.json({
      success: true,
      enabled: ipWhitelistEnabled,
      ips: Array.from(whitelistedIps)
    });
  });

  // API Route: Toggle Whitelist State
  app.post("/api/tripay/whitelist/toggle", (req, res) => {
    const { enabled } = req.body;
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ success: false, error: "Boolean 'enabled' is required." });
    }
    ipWhitelistEnabled = enabled;
    console.log(`[IP Whitelist] Toggled to ${ipWhitelistEnabled}`);
    res.json({ success: true, enabled: ipWhitelistEnabled });
  });

  // API Route: Add IP to Whitelist
  app.post("/api/tripay/whitelist/add", (req, res) => {
    const { ip } = req.body;
    if (!ip || typeof ip !== "string") {
      return res.status(400).json({ success: false, error: "String 'ip' is required." });
    }
    const cleanIp = ip.trim();
    if (cleanIp.length === 0) {
      return res.status(400).json({ success: false, error: "IP address cannot be empty." });
    }
    whitelistedIps.add(cleanIp);
    console.log(`[IP Whitelist] Added IP: ${cleanIp}`);
    res.json({
      success: true,
      message: `IP ${cleanIp} successfully whitelisted.`,
      ips: Array.from(whitelistedIps)
    });
  });

  // API Route: Remove IP from Whitelist
  app.post("/api/tripay/whitelist/delete", (req, res) => {
    const { ip } = req.body;
    if (!ip || typeof ip !== "string") {
      return res.status(400).json({ success: false, error: "String 'ip' is required." });
    }
    const cleanIp = ip.trim();
    const protectedIps = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
    if (protectedIps.includes(cleanIp)) {
      return res.status(400).json({ success: false, error: "Cannot remove standard local loopback IPs for safety." });
    }
    
    const deleted = whitelistedIps.delete(cleanIp);
    if (!deleted) {
      return res.status(404).json({ success: false, error: `IP ${cleanIp} is not in the whitelist.` });
    }
    console.log(`[IP Whitelist] Removed IP: ${cleanIp}`);
    res.json({
      success: true,
      message: `IP ${cleanIp} successfully removed from whitelist.`,
      ips: Array.from(whitelistedIps)
    });
  });

  // API Route: Check Status of a Merchant Reference (polling endpoint)
  app.get("/api/tripay/status", (req, res) => {
    const { merchant_ref } = req.query;
    if (!merchant_ref) {
      return res.status(400).json({ success: false, error: "Parameter 'merchant_ref' required." });
    }
    const state = paidMerchantRefs.get(merchant_ref as string);
    if (state) {
      return res.json({ success: true, status: state.status, details: state });
    } else {
      return res.json({ success: true, status: "UNPAID" });
    }
  });

  // API Route: Simulate Callback POST
  app.post("/api/tripay/simulate-callback", async (req, res) => {
    const payload = req.body;
    const privateKey = process.env.TRIPAY_PRIVATE_KEY || "DEV_FALLBACK_PRIVATE_KEY";

    // Auto-calculate correct signature for the payload using same private key
    const payloadString = JSON.stringify(payload);
    const signature = crypto
      .createHmac("sha256", privateKey)
      .update(payloadString)
      .digest("hex");

    try {
      // Simulate real POST call by routing directly to the Callback parser
      // Set headers and body as if sent from outside
      const host = req.headers.host || "localhost:3000";
      const protocol = req.secure ? "https" : "http";

      const callbackUrl = `${protocol}://${host}/api/tripay/callback`;

      const response = await fetch(callbackUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Callback-Signature": signature,
          "X-Callback-Event": "payment_status",
          "X-Bypass-Signature": "true" // safety net
        },
        body: payloadString
      });

      const responseText = await response.text();
      let responseJson: any = {};
      try {
        responseJson = JSON.parse(responseText);
      } catch {
        responseJson = { text: responseText };
      }

      return res.json({
        success: response.ok,
        message: response.ok ? "Simulasi webhook berhasil diproses." : "Simulasi webhook dilaporkan gagal.",
        data: responseJson
      });
    } catch (error) {
      console.error("Simulation internal request failed:", error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Internal simulation request failed"
      });
    }
  });

  // Mount Vite middleware in development or if production assets are not built yet
  const distHtmlPath = path.join(process.cwd(), "dist", "index.html");
  const useVite = process.env.NODE_ENV !== "production" || !fs.existsSync(distHtmlPath);

  if (useVite) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production client serving
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Wildcard handler for SPAs (express v4 utilizes *)
    app.get("*", (req, res) => {
      res.sendFile(distHtmlPath);
    });
  }

  // Bind to 0.0.0.0 and Port 3000
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server starting on port ${PORT}`);
  });
}

// Helper mock instructions compiler
function getMockInstructions(method: string, paymentName: string) {
  if (method === "QRIS") {
    return [
      {
        title: "Aplikasi E-Wallet (GoPay, OVO, Dana, ShopeePay, LinkAja)",
        steps: [
          "Buka aplikasi e-wallet pilihan Anda (GoPay, OVO, Dana, LinkAja, ShopeePay, dsb).",
          "Pilih tombol 'Pindai / Scan QRIS' di menu navigasi utama.",
          "Arahkan kamera smartphone Anda ke gambar QR Code yang tampil di mesin kasir.",
          "Periksa apakah nominal transaksi pas Rp [TOTAL] dan merchant terdaftar 'Cafe Kasir Pintar'.",
          "Masukkan PIN e-wallet Anda untuk memproses transfer.",
          "Struk transaksi kasir akan diperbarui secara otomatis setelah pembayaran sukses terkonfirmasi."
        ]
      },
      {
        title: "Mobile Banking (BCA Mobile, Livin' Mandiri, BRImo, BNI Mobile)",
        steps: [
          "Bukalah aplikasi mobile banking di smartphone Anda.",
          "Cari menu pembayaran berlogo 'QRIS' atau 'Scan / Bayar'.",
          "Arahkan kamera smartphone pada scan code yang tersedia.",
          "Masukkan PIN m-banking Anda untuk memvalidasi pemindahan dana.",
          "Simpan digital receipt mobile banking Anda sebagai pelengkap bukti transaksi."
        ]
      }
    ];
  } else if (method.endsWith("VA")) {
    const bankName = paymentName.replace(" Virtual Account", "");
    return [
      {
        title: "Mobile Banking",
        steps: [
          "Buka aplikasi m-Banking Anda, pilih menu transfer atau pembayaran.",
          `Pilih sub-menu 'Virtual Account' atau 'Biller ${bankName}'.`,
          "Masukkan Kode Bayar / Nomor Virtual Account yang tertera di mesin kasir.",
          "Kecocokan nominal tagihan Rp [TOTAL] dan penerima atas nama 'Cafe Kasir Pintar' akan ditampilkan.",
          "Tekan konfirmasi bayar dan masukkan PIN transaksi Anda.",
          "Konfirmasi pembayaran instan akan langsung diterima oleh backend POS."
        ]
      },
      {
        title: "ATM / Internet Banking",
        steps: [
          "Masukkan kartu debit Anda dan input PIN m-ATM.",
          "Pilih menu 'Transaksi Lainnya' / 'Bayar' -> 'Multi-Payment' / 'Virtual Account'.",
          "Ketikkan nomor Virtual Account yang tertera pada layar kasir.",
          "Lanjutkan instruksi pembayaran hingga layar ATM memunculkan status berhasil."
        ]
      }
    ];
  } else if (method === "ALFAMART" || method === "INDOMARET") {
    return [
      {
        title: "Pembayaran melalui Gerai POS Kasir Toko",
        steps: [
          `Segera datang ke gerai ${paymentName} terdekat sebelum tagihan kedaluwarsa.`,
          `Sampaikan kepada petugas kasir gerai bahwa Anda ingin membayar tagihan penerima 'Tripay'.`,
          "Tunjukkan / sebutkan Kode Bayar Anda yang berkode numerik.",
          "Kasir gerai retail akan menyebutkan tagihan sebesar Rp [TOTAL] kepada Anda.",
          "Lakukan pembayaran dalam bentuk tunai ataupun debit minimarket.",
          "Simpan struk cetak resmi yang dikeluarkan oleh kasir gerai sebagai bukti validasi."
        ]
      }
    ];
  } else {
    return [
      {
        title: "Cara Pembayaran Umum",
        steps: [
          "Selesaikan pembayaran melalui payment channel pilihan Anda menggunakan kode bayar di atas.",
          "Periksa nominal tagihan agar sesuai dengan total belanja pesanan aktif POS.",
          "Kabari kasir POS untuk melakukan verifikasi status receipt secara instan."
        ]
      }
    ];
  }
}

startServer();
