const express = require("express")
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const User = require("../models/User.model")
require("dotenv").config()

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET


// Register
router.post("/register", async (req, res) => {
  try {
    const { fullName, email, password } = req.body

  
    if (!fullName || !email || !password) {
      return res.status(400).json({
        message: "All fields are required"
      })
    }

    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return res.status(400).json({
        message: "User Already Exist, Please Login."
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await User.create({
      fullName,
      email,
      password: hashedPassword
    })

    const token = jwt.sign(
      { id: user._id },
      JWT_SECRET,
      { expiresIn: "24h" }
    )

    res.status(201).json({
      message: "User Register Successfully.",  
      token,
      fullName: user.fullName
    })

  } catch (error) {
    console.error("REGISTER ERROR:", error)
    res.status(500).json({
      message: "Server Error",
      error: error.message
    })
  }
})

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" })
    }

    const user = await User.findOne({ email })
    if (!user) {
      return res.status(404).json({ message: "User Not Found!" })
    }

    const isPasswordMatched = await user.comparePassword(password)
    if (!isPasswordMatched) {
      return res.status(400).json({ message: "Invalid credentials" })
    }

    const token = jwt.sign(
      { id: user._id },
      JWT_SECRET,
      { expiresIn: "24h" }
    )

    res.status(200).json({
      message: "Login Successful",
      token,
      fullName: user.fullName
    })

  } catch (error) {
    console.error("LOGIN ERROR:", error)
    res.status(500).json({
      message: "Server Error While Login",
      error: error.message
    })
  }
})


module.exports = router
