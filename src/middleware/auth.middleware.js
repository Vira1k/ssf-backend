"use strict";
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

module.exports = async (req, res, next) => {
    if (req.ssfAuthenticated) return next();
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || "");
    if (!match) return res.status(401).json({ success: false, message: "Authentication required." });
    let decoded;
    try {
        decoded = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (!Number.isSafeInteger(decoded.id)) throw new Error("Invalid identity");
    } catch {
        return res.status(401).json({ success: false, message: "Unauthorized." });
    }
    try {
        const user = await prisma.user.findUnique({
            where: { id: decoded.id },
            select: { id: true, fullName: true, mobile: true, role: true, status: true, isActive: true, groupId: true }
        });
        if (!user || !user.isActive || user.status !== "APPROVED") {
            return res.status(403).json({ success: false, message: "Account is inactive or unapproved." });
        }
        req.user = user;
        req.ssfAuthenticated = true;
        return next();
    } catch (error) {
        console.error("Authorization lookup failed", error.code || error.name);
        return res.status(503).json({ success: false, message: "Authentication service temporarily unavailable." });
    }
};
