import Course from "../models/courseModel.js"
import Review from "../models/reviewModel.js"


export const createReview = async (req, res) => {
    try {
        const { rating, comment, courseId } = req.body
        const userId = req.userId

        const course = await Course.findById(courseId)
        if (!course) {
            return res.status(400).json({ message: "Course is not found" })
        }

        if (String(course.creator) === String(userId)) {
            return res.status(403).json({ message: "You can't review your own course" })
        }

        const alreadyReviewed = await Review.findOne({ course: courseId, user: userId })
        if (alreadyReviewed) {
            return res.status(400).json({ message: "You have already reviewed this course" })
        }
        const review = new Review({
            course: courseId,
            user: userId,
            rating,
            comment
        })
        await review.save()

        course.reviews.push(review._id)
        await course.save()

        return res.status(201).json(review)

    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Failed to create review" })
    }
}

export const getReviews = async (req, res) => {
    try {
        const review = await Review.find({}).populate("user course").sort({ reviewedAt: -1 })
        return res.status(200).json(review)

    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Failed to get review" })
    }
}