// server.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// serve public folder
app.use(express.static(path.join(__dirname, "public")));

// map من userId -> socket.id
const users = new Map();

io.on("connection", (socket) => {
  console.log("🔌 جديد متصل:", socket.id);

  // العميل يرسل تسجيل باسم الID بتاعه
  socket.on("register", (userId) => {
    users.set(userId, socket.id);
    socket.userId = userId;
    console.log("✅ مسجل:", userId, "=>", socket.id);
    // نبلّغ المرسل ان التسجيل نجح
    socket.emit("registered", userId);
  });

  // استقبال رسالة خاصة { to: "<id>", text: "..." }
  socket.on("privateMessage", ({ to, text }) => {
    console.log(`📨 from ${socket.userId} to ${to}: ${text}`);
    const targetSocketId = users.get(to);
    const payload = { from: socket.userId || "unknown", to, text, time: Date.now() };

    if (targetSocketId) {
      // ابعته للمستلم فقط
      io.to(targetSocketId).emit("privateMessage", payload);
      // واعمل تأكيد للمرسل
      socket.emit("delivered", { to, text });
    } else {
      // لو مش متصل اعمل إخطار للمرسل
      socket.emit("notDelivered", { to, text, reason: "user-not-connected" });
    }
  });

  socket.on("disconnect", () => {
    if (socket.userId) {
      users.delete(socket.userId);
      console.log("❌ disconnected user:", socket.userId);
    } else {
      console.log("❌ socket disconnected:", socket.id);
    }
  });
});

// optional: صفحة بسيطة تعرض المستخدمين المتصلين (debug)
app.get("/online", (req, res) => {
  res.json(Array.from(users.keys()));
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`🚀 server running on http://localhost:${PORT}`));
