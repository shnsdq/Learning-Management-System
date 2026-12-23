import User from "../models/userModel.js"
import validator from "validator"
import bcrypt from "bcryptjs"
import genToken from "../config/token.js"
import sendMail from '../config/sendMail.js'

export const signup = async (req, res) => {
    try {
        const { name, email, password, role } = req.body
        let existUser = await User.findOne({ email })
        if (existUser) {
            return res.status(400).json({ message: "User already exist" })
        }
        if (!validator.isEmail(email)) {
            return res.status(400).json({ message: "Enter valid email" })
        }
        if (password.length < 8) {
            return res.status(400).json({ message: "Enter strong password" })
        }
        let hashPassword = await bcrypt.hash(password, 10)
        const user = await User.create({
            name,
            email,
            password: hashPassword,
            role
        })
        let token = await genToken(user._id)
        res.cookie("token", token, {
            httpOnly: true,
            secure: true,
            sameSite: "none",
            maxAge: 7 * 24 * 60 * 60 * 1000
        })

        const safeUser = await User.findById(user._id)
            .select('-password -resetOtp -otpExpires -isOtpVerified')
            .populate("enrolledCourses") //currentUser controller is populating enrolledCourses also so the data should be in sync across app

        return res.status(200).json({ message: "SignUp successful", user: safeUser })

    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Internal server" })
    }
}

export const login = async (req, res) => {
    try {
        const { email, password } = req.body
        let user = await User.findOne({ email })
        if (!user) {
            return res.status(400).json({ message: "User does not exist" })
        }
        let isMatch = await bcrypt.compare(password, user.password)
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid credentials" })
        }
        let token = await genToken(user._id)
        res.cookie("token", token, {
            httpOnly: true,
            secure: true,
            sameSite: "none",
            maxAge: 7 * 24 * 60 * 60 * 1000
        })

        const safeUser = await User.findById(user._id)
            .select('-password -resetOtp -otpExpires -isOtpVerified')
            .populate("enrolledCourses")

        return res.status(200).json({ message: "Login successful", user: safeUser })

        //return res.status(200).json({ message: "Login successful", user })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Login error" })
    }
}

export const logout = async (req, res) => {
    try {
        await res.clearCookie("token", { httpOnly: true, secure: true, sameSite: "none" })
        res.status(200).json({ message: "Logout successful" })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Logout error" })
    }
}

export const sendOTP = async (req, res) => {
    try {
        const { email } = req.body
        const user = await User.findOne({ email })
        if (!user) {
            return res.status(400).json({ message: "User does not exist" })
        }

        const otp = Math.floor(1000 + Math.random() * 9000).toString()

        user.resetOtp = otp
        user.otpExpires = Date.now() + 5 * 60 * 1000 // OTP expires in 5 minutes
        user.isOtpVerified = false

        await user.save()
        await sendMail(email, otp)

        return res.status(200).json({ message: "OTP sent successfully" })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Send OTP error" })
    }
}

export const verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body
        const user = await User.findOne({ email })
        if (!user || user.resetOtp !== otp || user.otpExpires < Date.now()) {
            return res.status(400).json({ message: "Invalid or expired OTP" })
        }

        user.isOtpVerified = true
        user.resetOtp = undefined
        user.otpExpires = undefined

        await user.save()

        return res.status(200).json({ message: "OTP verified successfully" })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Verify OTP error" })
    }
}

export const resetPassword = async (req, res) => {
    try {
        const { email, newPassword } = req.body
        const user = await User.findOne({ email })
        if (!user) {
            return res.status(400).json({ message: "User does not exist" })
        }
        if (!user.isOtpVerified) {
            return res.status(400).json({ message: "Please verify your OTP first" })
        }
        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ message: "Enter strong password" })
        }
        const salt = await bcrypt.genSalt(10)
        user.password = await bcrypt.hash(newPassword, salt)
        user.isOtpVerified = false
        await user.save()
        return res.status(200).json({ message: "Password reset successfully" })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Reset password error" })
    }
}

export const googleAuth = async (req, res) => {
    try {
        const { name, email, role } = req.body
        let user = await User.findOne({ email })
        if (!user) {

            // Validate that a role was actually provided for new accounts
            if (!role) {
                return res.status(400).json({
                    message: "Account not found. Please sign up first and select a role."
                });
            }

            user = await User.create({
                name,
                email,
                role
            })
        }
        let token = await genToken(user._id)
        res.cookie("token", token, {
            httpOnly: true,
            secure: true,
            sameSite: "none",
            maxAge: 7 * 24 * 60 * 60 * 1000
        })
        const safeUser = await User.findById(user._id)
            .select('-password -resetOtp -otpExpires -isOtpVerified')
            .populate("enrolledCourses")

        return res.status(200).json({ message: "Login successful", user: safeUser })
        // return res.status(200).json(user)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Internal server" })
    }
}