const cors = require("cors");
const express = require("express");
const creditRoutes = require("./src/routes/creditRoutes");

const app = express();

// ✅ Enable CORS (VERY IMPORTANT)
app.use(cors());

// Middleware
app.use(express.json());

// Routes
app.use("/api/credit", creditRoutes);

// Port
const PORT = process.env.PORT || 5000;

// Server start
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});