import {supabase, BUCKET} from './config/storage.js'

const {data,error} = await supabase.storage.getBucket(BUCKET)
console.log(data,error)