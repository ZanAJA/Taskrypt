import { AuthForm } from "@/components/AuthForm";
export const metadata={title:"Sign in"};
export const dynamic="force-dynamic";
export default function SignInPage(){
  const testAccountsEnabled=process.env.NODE_ENV!=="production"||process.env.TASKRYPT_TEST_MODE==="1";
  return <AuthForm mode="signin" testAccountsEnabled={testAccountsEnabled}/>;
}
