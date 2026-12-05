import { browser, $ } from '@wdio/globals'
import { gitlabConfig } from '../config'

const SIGN_IN_PATH = '/users/sign_in'
const USERNAME_FIELD = '#user_login'
const PASSWORD_FIELD = '#user_password'
const SUBMIT_BUTTON = '[data-testid="sign-in-button"]'

export async function signInAsRoot(): Promise<void> {
  await browser.url(SIGN_IN_PATH)
  await $(USERNAME_FIELD).setValue(gitlabConfig.rootUser)
  await $(PASSWORD_FIELD).setValue(gitlabConfig.rootPassword)
  await $(SUBMIT_BUTTON).click()
  await browser.waitUntil(async () => !(await browser.getUrl()).includes(SIGN_IN_PATH), {
    timeoutMsg: 'Signing in as root did not leave the sign-in page',
  })
}
