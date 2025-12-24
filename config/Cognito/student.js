import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const studentCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const studentUserPoolId = process.env.STUDENT_COGNITO_USER_POOL_ID
const studentClientId = process.env.STUDENT_COGNITO_CLIENT_ID
const studentClientSecret = process.env.STUDENT_COGNITO_CLIENT_SECRET
const studentCognito_signing_url = process.env.STUDENT_COGNITO_SIGNING_KEY


export { studentCognitoIdentityServiceProvider, studentUserPoolId, studentClientId, studentClientSecret, studentCognito_signing_url }