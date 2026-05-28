const router = require("express").Router();

const {
  googleLogin,
  googleCallback,
} = require("../controllers/authController");

router.get("/google", googleLogin);
console.log("Auth routes initialized");

router.get("/google/callback", googleCallback);


module.exports = router;

