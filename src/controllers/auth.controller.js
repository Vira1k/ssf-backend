"use strict";
const prisma = require("../config/prisma");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const { timingSafeEqual } = require("node:crypto");

const safeUser = ({ password, ...user }) => user;
const validPassword = p => typeof p === "string" && p.length > 0 && Buffer.byteLength(p, "utf8") <= 72;
const isHash = p => /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(p);
const fail = (res, status, message) => res.status(status).json({ success: false, message });

exports.register = async (req, res) => {
    try {
        const { fullName, mobile, email, college, gender, password } = req.body || {};
        if (typeof fullName !== "string" || !fullName.trim() ||
            typeof mobile !== "string" || !/^\d{10}$/.test(mobile) ||
            !["MALE", "FEMALE", "OTHER"].includes(gender) ||
            !validPassword(password) || password.length < 8 ||
            (email != null && typeof email !== "string") ||
            (college != null && typeof college !== "string")) {
            return fail(res, 400, "Enter valid details and a password of at least 8 characters (maximum 72 bytes).");
        }
        const formattedEmail = email?.trim() || null;
        const existing = await prisma.user.findFirst({
            where: { OR: [{ mobile }, ...(formattedEmail ? [{ email: formattedEmail }] : [])] },
            select: { id: true }
        });
        if (existing) return fail(res, 400, "Volunteer already exists.");
        const user = await prisma.user.create({ data: {
            fullName: fullName.trim(), mobile, email: formattedEmail, college, gender,
            password: await bcrypt.hash(password, 12)
        } });
        return res.status(201).json({ success: true, message: "Registration successful. Wait for Admin approval.", user: safeUser(user) });
    } catch (error) {
        if (error.code === "P2002") return fail(res, 400, "Volunteer already exists.");
        console.error("Registration failed", error.code || error.name);
        return fail(res, 500, "Registration failed. Please try again.");
    }
};

exports.login = async (req, res) => {
    try {
        const { mobile, password } = req.body || {};
        if (typeof mobile !== "string" || !validPassword(password)) return fail(res, 400, "Invalid credentials.");
        const user = await prisma.user.findUnique({ where: { mobile } });
        if (!user) return fail(res, 401, "Invalid credentials.");
        const hashed = isHash(user.password);
        const entered = Buffer.from(password);
        const stored = Buffer.from(user.password);
        const matches = hashed ? await bcrypt.compare(password, user.password) :
            entered.length === stored.length && timingSafeEqual(entered, stored);
        if (!matches) return fail(res, 401, "Invalid credentials.");
        if (user.status !== "APPROVED" || !user.isActive) return fail(res, 403, "Account is not active or awaiting Admin approval.");
        if (!hashed) {
            const migrated = await prisma.user.updateMany({
                where: { id: user.id, password: user.password, isActive: true, status: "APPROVED" },
                data: { password: await bcrypt.hash(password, 12) }
            });
            if (migrated.count !== 1) return fail(res, 409, "Account changed. Please try signing in again.");
        }
        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "7d" });
        return res.status(200).json({ success: true, token, user: safeUser(user) });
    } catch (error) {
        console.error("Login failed", error.code || error.name);
        return fail(res, 500, "Login failed. Please try again.");
    }
};

exports.verifyToken = (req, res) => res.status(200).json({
    success: true, user: req.user
});
