import { test, expect, type Page } from '@playwright/test'

const admin = {
  email: process.env.E2E_ADMIN_EMAIL ?? 'madeenas.lk@gmail.com',
  password: process.env.E2E_ADMIN_PASSWORD ?? '123456',
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(admin|finance|gallery)\//)
}

test.describe('Customer order lifecycle: gallery inquiry to fulfillment', () => {
  test('places a fabric quote request from the gallery, then admin fulfills it into a sale', async ({ page }) => {
    const customerName = `E2E Customer ${Date.now()}`
    const customerPhone = `07${Date.now().toString().slice(-8)}`

    await page.goto('/gallery')
    await page.getByRole('button', { name: /Inspect & Inquire/i }).first().click()
    await page.getByRole('button', { name: /Request Quote \/ Order/i }).click()

    await page.getByPlaceholder('Your full name *').fill(customerName)
    await page.getByPlaceholder('Phone / WhatsApp number *').fill(customerPhone)
    await page.getByPlaceholder(/^Qty/).fill('2')
    await page.getByRole('button', { name: /Submit Inquiry/i }).click()

    await expect(page.getByText('Inquiry Sent')).toBeVisible()

    await login(page, admin.email, admin.password)
    await page.goto('/admin/customer-orders')

    await page.getByLabel('Search customer orders').fill(customerPhone)
    const orderRow = page.locator('tr', { hasText: customerPhone }).first()
    await expect(orderRow).toBeVisible()
    await expect(orderRow).toContainText('PENDING')
    await orderRow.getByRole('button', { name: 'Manage' }).click()

    const locationSelect = page.getByLabel('Fulfillment location')
    await expect(locationSelect).toBeVisible()
    const locationOptions = locationSelect.locator('option')
    await expect.poll(async () => locationOptions.count(), { timeout: 15000 }).toBeGreaterThan(1)
    await locationSelect.selectOption({ index: 1 })
    await page.getByLabel('Payment mode').selectOption('CASH')

    await page.getByRole('button', { name: /Fulfill & Post Sale/i }).click()
    await expect(page.getByRole('button', { name: /Fulfill & Post Sale/i })).toHaveCount(0)

    await page.getByLabel('Search customer orders').fill(customerPhone)
    const fulfilledRow = page.locator('tr', { hasText: customerPhone }).first()
    await expect(fulfilledRow).toContainText('DELIVERED')
  })
})
