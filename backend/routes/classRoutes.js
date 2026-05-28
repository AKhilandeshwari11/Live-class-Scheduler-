const router = require("express").Router();
const auth = require("../middleware/authMiddleware");
const { createClass, getClasses, cancelClass } = require("../controllers/classController");

router.post("/create", auth, createClass);
router.get("/", auth, getClasses);
router.delete("/:id", auth, cancelClass);

module.exports = router;
