require("dotenv").config();
const express = require("express");
const app = express();

const mongoose = require("mongoose");

mongoose
  .connect(process.env.DB_CONN_STRING)
  .then(() => console.log("connected to mongodb."))
  .catch((err) => console.error("MongoDB connection error:", err));

// middleware
app.use(express.json());

// routes
const auth_routes = require("./routes/authRoutes");
const user_routes = require("./routes/userRoute");

app.use("/v1/auth", auth_routes);
app.use("/v1/user", user_routes);

app.listen(3000, () => console.log("server is running.."));
