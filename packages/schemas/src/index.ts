import { z } from 'zod';
import { ACCOUNT_TYPES, ORG_ROLES, PROVENANCE } from '@checkcar/domain';

/** Schémas Zod partagés web/mobile/serveur. Messages en français. */

export const emailSchema = z.string().trim().min(1, 'E-mail requis').email('E-mail invalide');

export const passwordSchema = z
  .string()
  .min(10, '10 caractères minimum')
  .max(128, '128 caractères maximum')
  .regex(/[A-Za-z]/, 'Au moins une lettre')
  .regex(/\d/, 'Au moins un chiffre');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Mot de passe requis'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    displayName: z.string().trim().min(2, '2 caractères minimum').max(60),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    accountType: z.enum(ACCOUNT_TYPES),
    acceptTerms: z.literal(true, { error: 'Vous devez accepter les conditions' }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Les mots de passe ne correspondent pas',
  });
export type SignupInput = z.infer<typeof signupSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Les mots de passe ne correspondent pas',
  });

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, '2 caractères minimum').max(60, '60 caractères maximum'),
  locale: z.enum(['fr', 'en']),
  accountType: z.enum(ACCOUNT_TYPES),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const organizationSchema = z.object({
  name: z.string().trim().min(2, '2 caractères minimum').max(80, '80 caractères maximum'),
});

/** Rôle `owner` exclu : la propriété se transfère, elle ne s'invite pas. */
export const invitationSchema = z.object({
  email: emailSchema,
  role: z.enum(ORG_ROLES).exclude(['owner']),
});

export const provenanceSchema = z.enum(PROVENANCE);

/** Transforme une erreur Zod en `{ champ: message }` pour les formulaires. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    out[key] ??= issue.message;
  }
  return out;
}
