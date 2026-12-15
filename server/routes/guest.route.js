import { Router } from 'express'
import { guestFileUrl, guestFolderFiles, guestTeam } from '../controllers/guest.controller.js'

// No login here on purpose: guests open a team with its private code.
// These routes only ever READ.
const router = Router()

router.get('/teams/:code', guestTeam)
router.get('/teams/:code/folders/:id/files', guestFolderFiles)
router.get('/teams/:code/files/:id/url', guestFileUrl)

export default router