import { z } from 'zod'

const email = z.string().trim().max(254).pipe(z.email('E-pochta noto‘g‘ri'))
const password = z.string().min(1, 'Parol kiritilmagan').max(256)
export const displayName = z.string().trim().min(2, 'Ism kamida 2 belgi').max(40, 'Ism 40 belgidan oshmasin')
  .refine(s => !/[<>\u0000-\u001f]/.test(s), 'Ismda ruxsat etilmagan belgilar bor')

export const RegisterSchema = z.strictObject({ email, password, displayName })
export type Register = z.infer<typeof RegisterSchema>

export const LoginSchema = z.strictObject({ email, password })
export type Login = z.infer<typeof LoginSchema>

export const UpdateMeSchema = z.strictObject({ displayName: displayName.optional(), showInLeaderboard: z.boolean().optional() })
  .refine(v => Object.keys(v).length > 0, 'Hech bo‘lmasa bitta maydon kerak')
export type UpdateMe = z.infer<typeof UpdateMeSchema>

export const ChangePasswordSchema = z.strictObject({ currentPassword: password, newPassword: password })
export type ChangePassword = z.infer<typeof ChangePasswordSchema>

export const DeleteMeSchema = z.strictObject({ password })
export type DeleteMe = z.infer<typeof DeleteMeSchema>
