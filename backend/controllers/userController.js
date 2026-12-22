import uploadOnCloudinary from "../config/cloudinary.js";
import User from "../models/userModel.js";

export const getCurrentUser = async (req, res) => {
    try {
        const userId = req.userId;
        const user = await User.findById(userId).select('-password -resetOtp -otpExpires -isOtpVerified').populate("enrolledCourses"); // Exclude password from the response
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        return res.status(200).json(user);
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "GetCurrentUser error" });
    }
}

export const updateProfile = async (req, res) => {
    try {
        const userId = req.userId
        const { description, name } = req.body

        const updateData = {}
        if (name?.trim()) updateData.name = name.trim()
        if (description !== undefined) updateData.description = description
        if (req.file) {
            updateData.photoUrl = await uploadOnCloudinary(req.file.path)
        }

        const user = await User.findByIdAndUpdate(userId, updateData, { new: true })
            .select("-password -resetOtp -otpExpires -isOtpVerified")
            .populate("enrolledCourses")

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }
        return res.status(200).json(user)
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "updateProfile error" })
    }
}