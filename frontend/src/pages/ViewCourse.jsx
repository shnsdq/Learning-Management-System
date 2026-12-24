import React, { useEffect, useState } from 'react'
import { FaArrowLeftLong } from 'react-icons/fa6'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router-dom'
import { setCourseData, setSelectedCourse } from '../redux/courseSlice'
import img from '../assets/empty.jpg'
import { FaStar } from "react-icons/fa";
import { FaPlayCircle } from "react-icons/fa";
import { FaLock } from "react-icons/fa";
import { serverUrl } from '../App'
import axios from 'axios'
import Card from '../component/Card'
import { toast } from 'react-toastify'
import { ClipLoader } from 'react-spinners'
import { setUserData } from '../redux/userSlice'

const ViewCourse = () => {

  const navigate = useNavigate()
  const { courseId } = useParams()
  const { courseData, selectedCourse } = useSelector(state => state.course)
  const { userData } = useSelector(state => state.user)
  const dispatch = useDispatch()
  const [selectedLecture, setSelectedLecture] = useState(null)
  const [creatorData, setCreatorData] = useState(null)
  const [creatorCourses, setCreatorCourses] = useState(null)
  const [justEnrolled, setJustEnrolled] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [loading, setLoading] = useState(false)

  // Fetch fresh user data every time the component loads or courseId changes
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await axios.get(serverUrl + "/api/user/getcurrentuser", { withCredentials: true });
        // This ensures Redux is always up-to-date when navigating back to this page
        dispatch(setUserData(response.data || response.data.user))
      } catch (error) {
        console.error('Error fetching current user:', error);
      }
    };
    fetchCurrentUser();
  }, [courseId, dispatch]) // Runs when landing or returning to this page

  const fetchCourseData = async () => {
    if (!courseData) return;
    const matchedCourse = courseData.find((course) => course._id === courseId)
    if (matchedCourse) {
      dispatch(setSelectedCourse(matchedCourse))
    }
  }

  useEffect(() => {
    const handleCreator = async () => {
      if (selectedCourse?.creator) {
        try {
          const result = await axios.post(serverUrl + "/api/course/creator", { userId: selectedCourse.creator }, { withCredentials: true })

          setCreatorData(result.data)
        } catch (error) {

        }
      }
    }

    handleCreator()
  }, [selectedCourse])

  useEffect(() => { setJustEnrolled(false) }, [courseId])

  const isEnrolled =
    justEnrolled ||
    !!userData?.enrolledCourses?.some(c => String(c?._id || c) === String(courseId))

  useEffect(() => {
    fetchCourseData()

  }, [courseData, courseId, userData])

  useEffect(() => {
    if (creatorData?._id && courseData.length > 0) {
      const creatorCourse = courseData.filter((course) => course.creator === creatorData?._id && course._id !== courseId)
      setCreatorCourses(creatorCourse)
    }

  }, [creatorData, courseData, courseId])

  const handleEnroll = async (userId, courseId) => {
    try {
      const orderData = await axios.post(serverUrl + "/api/order/razorpay-order", { userId, courseId }, { withCredentials: true })

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: orderData.data.amount,
        currency: 'INR',
        name: "VIRTUAL COURSES",
        description: "COURSE ENROLLMENT PAYMENT",
        order_id: orderData.data.id,
        handler: async function (response) {

          try {
            const verifyPayment = await axios.post(serverUrl + "/api/order/verifypayment", {
              ...response,
              courseId,
              userId
            },
              { withCredentials: true })

            // Immediately refresh user profile in Redux right after successful payment verification
            const userUpdate = await axios.get(serverUrl + "/api/user/getcurrentuser", { withCredentials: true });
            dispatch(setUserData(userUpdate.data || userUpdate.data.user))

            const saved = userUpdate.data.enrolledCourses?.some(c => String(c?._id || c) === String(courseId))
            if (saved) {
              setJustEnrolled(true)
              toast.success(verifyPayment.data.message)
            } else {
              toast.error("Payment received, but enrollment didn't save. Please contact support.")
            }

          } catch (error) {
            toast.error(error?.response?.data?.message || "Payment verification failed")
          }
        }
      }

      const rzp = new window.Razorpay(options)
      rzp.open()

    } catch (error) {
      toast.error(error?.response?.data?.message || "Payment verification failed")
    }
  }

  const handleReview = async () => {
    setLoading(true)
    try {
      const result = await axios.post(serverUrl + '/api/review/createreview', { rating, comment, courseId }, { withCredentials: true })

      const fresh = await axios.get(serverUrl + "/api/course/getpublished", { withCredentials: true })
      dispatch(setCourseData(fresh.data)) //avgRating func needs this updated courseData

      setLoading(false)
      toast.success("Review Added")
      setRating(0)
      setComment("")

    } catch (error) {
      setLoading(false)
      toast.error(error?.response?.data?.message)

    }
  }

  const isCreator =
    !!userData?._id &&
    String(selectedCourse?.creator?._id || selectedCourse?.creator) === String(userData._id)

  const calculateAvgReview = (reviews) => {
    if (!reviews || reviews.length === 0) {
      return 0
    }

    const total = reviews.reduce((sum, review) => sum + review.rating, 0)
    return (total / reviews.length).toFixed(1)
  }

  const avgRating = calculateAvgReview(selectedCourse?.reviews)


  return (
    <div className='min-h-screen bg-gray-50 p-6'>
      <div className='max-w-6xl mx-auto bg-white shadow-md rounded-xl p-6 space-y-6 relative'>

        {/* top section */}
        <div className='flex flex-col md:flex-row gap-6'>

          {/* thumbnail */}
          <div className='w-full md:w-1/2'>
            <FaArrowLeftLong className='text-[black] w-[22px] h-[22px] cursor-pointer' onClick={() => navigate("/")} />
            {selectedCourse?.thumbnail
              ? <img src={selectedCourse?.thumbnail} alt="" className='rounded-xl border-black w-full object-cover' />
              : <img src={img} alt="" className='rounded-xl border-black w-full object-cover' />}

          </div>

          {/* courseInfo */}
          <div className='flex-1 space-y-2 mt-[20px]'>
            <h2 className='text-2xl font-bold'>{selectedCourse?.title} </h2>
            <p className='text-gray-600'>{selectedCourse?.subTitle} </p>

            <div className='flex items-start flex-col justify-between'>
              <div className='text-yellow-500 font-medium flex gap-2'>
                <span className='flex items-center justify-start gap-1'><FaStar />{avgRating} </span>
                <span className='text-gray-400'>({selectedCourse?.reviews?.length || 0} Reviews) </span>
              </div>

              <div >
                <span className='text-xl font-semibold text-black'>{selectedCourse?.price} </span>{" "}
                <span className='line-through text-sm text-gray-400'>₹599</span>
              </div>

              <ul className='text-sm text-gray-700 space-y-1 pt-2'>
                <li>✅ 10+ hours of video content </li>
                <li>✅ Lifetime across to course materials</li>
              </ul>
              {!isEnrolled && !isCreator

                ? <button className='bg-[black] text-white px-6 py-2 rounded hover:bg-gray-700 mt-3 cursor-pointer ' onClick={() => handleEnroll(userData?._id, courseId)}>Enroll Now</button>
                : <button className='bg-green-100 text-green-500 px-6 py-2 rounded hover:bg-gray-700 mt-3 cursor-pointer ' onClick={() => navigate(`/viewlecture/${courseId}`)}>Watch Now</button>}

            </div>
          </div>

        </div>

        {/*  */}
        <div>
          <h2 className='text-xl font-semibold md-2'>What You'll Learn</h2>
          <ul className='list-disc pl-6 text-gray-700 space-y-1'>
            <li>Learn {selectedCourse?.category} from Beginning</li>
          </ul>
        </div>

        <div>
          <h2 className='text-xl font-semibold mb-2'>Who This Course is For</h2>
          <p className='text-gray-700'>Beginners, aspiring developers and professionals looking to upgrade their skills.</p>
        </div>

        {/* lower section */}

        <div className='flex flex-col md:flex-row gap-6'>

          <div className='bg-white w-full md:w-2/5 p-6 rounded-2xl shadow-lg border border-gray-300'>
            <h2 className='text-xl font-bold mb-1 text-gray-800'>Course Curriculum</h2>
            <p className='text-sm text-gray-500 mb-4'>
              {selectedCourse?.lectures?.length} Lectures
            </p>

            <div className='flex flex-col gap-3'>
              {selectedCourse?.lectures?.map((lecture, index) => (

                <button key={index}
                  disabled={!lecture.isPreviewFree}
                  onClick={() => {
                    if (lecture.isPreviewFree) {
                      setSelectedLecture(lecture)
                    }
                  }}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg border transition-all duration-200 text-left ${lecture.isPreviewFree ? "hover:bg-gray-100 cursor-pointer border-gray-300" : "cursor-not-allowed opacity-60 border-gray-200"} ${selectedLecture?.lectureTitle === lecture?.lectureTitle ? "bg-gray-100 border-gray-400" : ""}`}>
                  <span className='text-lg text-gray-700'>
                    {lecture.isPreviewFree ? <FaPlayCircle /> : <FaLock />}
                  </span>
                  <span className='text-sm font-medium text-gray-800'>{lecture?.lectureTitle} </span>
                </button>
              ))}
            </div>
          </div>

          <div className='bg-white w-full md:w-3/5 p-6 rounded-2xl shadow-lg border border-gray-200'>
            <div className='aspect-video w-full rounded-lg overflow-hidden mb-4 bg-black flex items-center justify-center'>
              {
                selectedLecture?.videoUrl
                  ? <video src={selectedLecture?.videoUrl} controls className='w-full h-full object-cover' />
                  : <span className='text-white text-sm'>
                    Select a preview lecture to watch
                  </span>
              }

            </div>
          </div>
        </div>

        {/* reviews */}
        {!isCreator && (
          <div className='mt-8 border-t pt-6'>
            <h2 className='text-xl font-semibold mb-2'>
              Write a Review
            </h2>
            <div className='mb-4'>
              <div className='flex gap-1 mb-2'>
                {
                  [1, 2, 3, 4, 5].map((star) => (
                    <FaStar key={star}
                      onClick={() => setRating(star)}
                      className={`cursor-pointer ${star <= rating ? "fill-amber-300" : "fill-gray-300"}`} />
                  ))
                }
              </div>
              <textarea onChange={(e) => setComment(e.target.value)} value={comment} className='w-full border border-gray-300 rounded-lg p-2' placeholder='Write your review here...' rows={3} />

              <button className='bg-black text-white mt-3 px-4 py-2 rounded hover:bg-gray-800' disabled={loading} onClick={handleReview}> {loading ? <ClipLoader size={30} color='white' /> : "Submit Review "}</button>

            </div>

          </div>
        )}
        {/* for creator info */}
        <div className='flex items-center gap-4 pt-4 border-t'>
          {creatorData?.photoUrl
            ? <img src={creatorData?.photoUrl} alt="" className=' border border-gray-400 w-16 h-16 rounded-full object-cover' />
            : <img src={img} alt="" className=' border border-gray-400 w-16 h-16 rounded-full object-cover' />
          }
          <div>
            <h2 className='text-lg font-semibold'>{creatorData?.name} </h2>
            <p className='md:text-sm text-gray-600 text-[10px] '>{creatorData?.description} </p>
            <p className='md:text-sm text-gray-600 text-[10px] '>{creatorData?.email} </p>
          </div>
        </div>

        <div>
          <p className='text-xl font-semibold mb-2'>Other Published Courses by the Educator</p>
        </div>

        <div className='w-full transition-all duration-300 py-[20px] flex items-start justify-center lg:justify-start flex-wrap gap-6 lg:px-[80px]  '>
          {
            creatorCourses?.map((course, index) => (
              <Card key={index} thumbnail={course.thumbnail} title={course.title} category={course.category} price={course.price} id={course._id} />
            ))
          }
        </div>

      </div>

    </div>
  )
}

export default ViewCourse