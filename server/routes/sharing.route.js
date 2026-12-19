import { Router } from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import {
    accept, decline, dropMember, guestAccess, guestPasscode, inviteMember, makeTeam, removeTeam, share, sharedFileUrl,
    sharedFolderFiles, sharesOf, teams, unshare, withMe
} from '../controllers/sharing.controller.js'

const router = Router()
router.use(requireAuth)

// teams
router.get('/teams', teams)
router.post('/teams', makeTeam)
router.delete('/teams/:id', removeTeam)
router.post('/teams/:id/members', inviteMember)
router.delete('/teams/:id/members', dropMember)
router.post('/teams/:id/accept', accept)
router.post('/teams/:id/decline', decline)
router.post('/teams/:id/guest', guestAccess)
router.post('/teams/:id/guest-passcode', guestPasscode)

// sharing my folders / files
router.get('/shares', sharesOf)
router.post('/shares', share)
router.delete('/shares/:id', unshare)

// what others shared with me
router.get('/with-me', withMe)
router.get('/folders/:id/files', sharedFolderFiles)
router.get('/files/:id/url', sharedFileUrl)

export default router