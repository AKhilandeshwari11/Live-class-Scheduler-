const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
connectDB();

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || "http://127.0.0.1:5500", credentials: true }));
app.use(express.json());

app.use("/auth", require("./routes/authRoutes"));
app.use("/classes", require("./routes/classRoutes"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
