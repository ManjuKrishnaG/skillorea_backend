import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const superTeacherCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const superTeacherUserPoolId = process.env.SUPER_TEACHER_COGNITO_USER_POOL_ID
const superTeacherClientId = process.env.SUPER_TEACHER_COGNITO_CLIENT_ID
const superTeacherClientSecret = process.env.SUPER_TEACHER_COGNITO_CLIENT_SECRET
const superTeacher_cognito_signing_url = process.env.SUPER_TEACHER_COGNITO_SIGNING_KEY


export { superTeacherCognitoIdentityServiceProvider, superTeacherUserPoolId, superTeacherClientId, superTeacherClientSecret, superTeacher_cognito_signing_url }