import { hashPassword, verifyPassword } from "../auth"

describe("Auth utilities", () => {
  describe("hashPassword", () => {
    it("should hash a password", async () => {
      const password = "testpassword123"
      const hashedPassword = await hashPassword(password)
      
      expect(hashedPassword).toBeDefined()
      expect(hashedPassword).not.toBe(password)
      expect(hashedPassword.length).toBeGreaterThan(0)
    })
  })

  describe("verifyPassword", () => {
    it("should verify a correct password", async () => {
      const password = "testpassword123"
      const hashedPassword = await hashPassword(password)
      
      const isValid = await verifyPassword(password, hashedPassword)
      expect(isValid).toBe(true)
    })

    it("should reject an incorrect password", async () => {
      const password = "testpassword123"
      const wrongPassword = "wrongpassword"
      const hashedPassword = await hashPassword(password)
      
      const isValid = await verifyPassword(wrongPassword, hashedPassword)
      expect(isValid).toBe(false)
    })
  })
})