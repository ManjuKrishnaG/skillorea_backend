import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const teacherCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const teacherUserPoolId = process.env.TEACHER_COGNITO_USER_POOL_ID
const teacherClientId = process.env.TEACHER_COGNITO_CLIENT_ID
const teacherClientSecret = process.env.TEACHER_COGNITO_CLIENT_SECRET
const teacherCognito_signing_url = process.env.TEACHER_COGNITO_SIGNING_KEY


export { teacherCognitoIdentityServiceProvider, teacherUserPoolId, teacherClientId, teacherClientSecret, teacherCognito_signing_url }