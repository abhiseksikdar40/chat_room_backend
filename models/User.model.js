const mongoose  = require('mongoose')
const bcrypt = require("bcrypt")


const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = async function(password) {
  return bcrypt.compare(password, this.password)
}

const User = mongoose.model("User", userSchema)

module.exports = User
