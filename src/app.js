const express = require("express");
const cors = require("cors");
const prisma = require("./config/prisma");
const auth = require("./middleware/auth.middleware");
const adminOnly = (req, res, next) => req.user?.role === "ADMIN" ? next() : res.status(403).json({success:false,message:"Admin access required."});
const notificationRoutes =
    require("./routes/notification.routes");

// ==============================
// Import Routes
// ==============================

const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const studentRoutes = require("./routes/student.routes");
const scheduleRoutes = require("./routes/schedule.routes");
const groupRoutes = require("./routes/group.routes");
const volunteerRoutes = require("./routes/volunteer.routes");
const reportRoutes = require("./routes/report.routes");
const attendanceRoutes = require("./routes/attendance.routes");
const campRoutes = require("./routes/camp.routes");
const profileRoutes = require("./routes/profile.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const marksRoutes = require("./routes/marks.routes");
const availabilityRoutes = require("./routes/availability.routes");
const announcementRoutes =
require("./routes/announcement.routes");

// ==============================
// Create Express App
// ==============================

const app = express();

// ==============================
// Middlewares
// ==============================

app.disable("x-powered-by");
app.use(cors());
app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    next();
});

app.use(express.json());

app.use(
    express.urlencoded({
        extended: true
    })
);

// ==============================
// Health Check
// ==============================

app.get("/api/health", (req, res) => {

    res.status(200).json({

        success: true,
        message: "SSF Teaching Management System API Running 🚀",
        version: "1.1.0",
        timestamp: new Date()

    });

});

app.get("/api/ready", async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({success:true, database:"ready"});
    } catch {
        res.status(503).json({success:false, database:"unavailable"});
    }
});

// ==============================
// Default Route
// ==============================

app.get("/", (req, res) => {

    res.json({

        success: true,
        message: "Welcome to SSF Teaching Management System"

    });

});

// ==============================
// API Routes
// ==============================

// Authentication
app.use("/api/auth", authRoutes);

// All subsequent API routes require a valid active account.
app.use("/api", auth);

app.use(
    "/api/notifications",
    notificationRoutes
);
app.use(
    "/api/announcements",
    (req, res, next) => req.method === "POST" ? adminOnly(req, res, next) : next(),
    announcementRoutes
);
// Admin
app.use("/api/admin", auth, adminOnly, adminRoutes);

// Students
app.use("/api/students", (req, res, next) => ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : adminOnly(req, res, next), studentRoutes);

// Groups
app.use("/api/groups", (req, res, next) => ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : adminOnly(req, res, next), groupRoutes);

// Schedules
app.use("/api/schedules", (req, res, next) => ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : adminOnly(req, res, next), scheduleRoutes);

// Volunteers
app.use("/api/volunteers", volunteerRoutes);

// Reports
app.use("/api/reports", reportRoutes);

// Attendance
app.use("/api/attendance", attendanceRoutes);

// ✅ Marks
app.use("/api/marks", marksRoutes);

// Camps
app.use("/api/camps", (req, res, next) => ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : adminOnly(req, res, next), campRoutes);

// Profile
app.use("/api/profile", profileRoutes);

// Analytics
app.use("/api/analytics", analyticsRoutes);
 
app.use(
    "/api/availability",
    availabilityRoutes
);
// ==============================
// 404 Route
// ==============================

app.use((req, res) => {

    res.status(404).json({

        success: false,
        message: "Route Not Found"

    });

});

// ==============================
// Export App
// ==============================

module.exports = app;