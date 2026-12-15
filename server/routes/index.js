import { Router } from 'express'
import systemRoutes from './system.route.js'
import notesRoutes from '../routes/notes.route.js'
import authRoutes from '../routes/auth.route.js'
import todosRoutes from '../routes/todo.route.js'
import foldersRoutes from '../routes/folder.route.js'
import filesRoutes from '../routes/file.route.js'
import vaultRoutes from '../routes/vault.route.js'
import sharingRoutes from '../routes/sharing.route.js'
import guestRoutes from '../routes/guest.route.js'
const router = Router()

router.use('/',systemRoutes)
router.use('/notes',notesRoutes)
router.use('/todos',todosRoutes)
router.use('/folders',foldersRoutes)
router.use('/files', filesRoutes)
router.use('/vault', vaultRoutes)
router.use('/sharing', sharingRoutes)
router.use('/guest', guestRoutes)
router.use('/auth',authRoutes)
export default router

