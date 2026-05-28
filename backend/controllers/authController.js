const oauth2Client = require("../config/google");
const { google } = require("googleapis");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const googleLogin = (req, res) => {
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "profile",
      "email",
      "https://www.googleapis.com/auth/calendar",
    ],
  });
  res.redirect(url);
};

const googleCallback = async (req, res) => {
  try {
    const { code } = req.query;
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ auth: oauth2Client, version: "v2" });
    const userInfo = await oauth2.userinfo.get();
    const { name, email } = userInfo.data;

    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ name, email });
    }

    user.accessToken = tokens.access_token;
    if (tokens.refresh_token) user.refreshToken = tokens.refresh_token;
    await user.save();

    const jwtToken = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    const frontendUrl = process.env.FRONTEND_URL || "http://127.0.0.1:5500";
    res.redirect(`${frontendUrl}/frontend/dashboard.html?token=${jwtToken}&userId=${user._id}`);
  } catch (err) {
    console.error(err);
    res.status(500).send("Auth Failed");
  }
};

module.exports = { googleLogin, googleCallback };
