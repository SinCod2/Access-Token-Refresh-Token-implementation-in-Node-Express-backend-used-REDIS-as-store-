const User = require("../models/userModel");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const redis_client = require("../redis_connect");

async function Register(req, res) {
  try {
    // Hash password before saving
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(req.body.password, salt);

    const user = new User({
      username: req.body.username,
      password: hashedPassword,
    });

    const saved_user = await user.save();
    res.json({
      status: true,
      message: "Registered successfully.",
      data: saved_user,
    });
  } catch (error) {
    // do logging in DB or file.
    res
      .status(400)
      .json({ status: false, message: "Something went wrong.", data: error });
  }
}

async function Login(req, res) {
  const username = req.body.username;
  const password = req.body.password;

  try {
    const user = await User.findOne({ username: username }).exec();

    if (user === null) {
      return res
        .status(401)
        .json({ status: false, message: "username or password is not valid." });
    }

    // Compare hashed password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res
        .status(401)
        .json({ status: false, message: "username or password is not valid." });
    }

    console.log("user", user);
    const access_token = jwt.sign(
      { sub: user._id },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_TIME },
    );
    console.log("access_token", access_token);
    const refresh_token = await GenerateRefreshToken(user._id);
    return res.json({
      status: true,
      message: "login success",
      data: { access_token, refresh_token },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ status: false, message: "login fail", data: error });
  }
}

async function Logout(req, res) {
  const user_id = req.userData.sub;
  const token = req.token;

  try {
    // remove the refresh token
    await redis_client.del(user_id.toString());

    // blacklist current access token
    await redis_client.set("BL_" + user_id.toString(), token);

    return res.json({ status: true, message: "success." });
  } catch (error) {
    return res
      .status(500)
      .json({ status: false, message: "Logout failed.", data: error });
  }
}

async function GetAccessToken(req, res) {
  const user_id = req.userData.sub;
  const access_token = jwt.sign(
    { sub: user_id },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_TIME },
  );
  const refresh_token = await GenerateRefreshToken(user_id);
  return res.json({
    status: true,
    message: "success",
    data: { access_token, refresh_token },
  });
}

async function GenerateRefreshToken(user_id) {
  const refresh_token = jwt.sign(
    { sub: user_id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_TIME },
  );

  try {
    await redis_client.set(
      user_id.toString(),
      JSON.stringify({ token: refresh_token }),
    );
  } catch (err) {
    console.error("Error storing refresh token in Redis:", err);
    throw err;
  }

  return refresh_token;
}

module.exports = {
  Register,
  Login,
  Logout,
  GetAccessToken,
};
