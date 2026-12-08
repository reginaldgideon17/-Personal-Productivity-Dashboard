import { Router } from "express";
import multer from "multer";
import { list, usage, upload, signedUrl, move, remove, MAX_FILE_BYTES } from "../controllers/file.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
const router = Router()
 
// Keep the uploaded file in memory (max 25 MB), then the controller sends it to Supabase
const receiveFile = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES } }).single('file')
 
function handleUpload(req, res, next) {
    receiveFile(req, res, (error) => {
        if (error) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ error: 'File is too big (25 MB at most)' })
            }
            console.log(error)
            return res.status(400).json({ error: 'Upload failed' })
        }
        next()
    })
}
 
router.use(requireAuth)
router.get('/', list)
router.get('/usage', usage)          // must come before '/:id' routes
router.post('/', handleUpload, upload)
router.get('/:id/url', signedUrl)
router.patch('/:id', move)
router.delete('/:id', remove)
export default router
 