import 'server-only';
import { sendSmtpMail } from '@/lib/smtp';

export { missingSmtpVariables } from '@/lib/smtp';

export async function sendValidationCode(email: string, code: string, nom: string): Promise<void> {
  const safeNom = nom.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1e3a5f; font-size: 22px; margin: 0;">School Manager RDC</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Validation de votre compte</p>
      </div>
      <div style="background: #f8fafc; border-radius: 12px; padding: 24px; text-align: center;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">Bonjour ${safeNom},</p>
        <p style="color: #334155; font-size: 15px; margin: 0 0 20px;">Voici votre code de validation :</p>
        <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #2563eb; background: white; border: 2px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 0 auto 20px; display: inline-block;">${code}</div>
        <p style="color: #64748b; font-size: 13px; margin: 0;">Ce code expire 15 minutes après sa création. Un renvoi ne prolonge pas sa validité. Ne le partagez avec personne.</p>
      </div>
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">Si vous n'avez pas créé de compte, ignorez cet email.</p>
    </div>
  `;

  const text = `School Manager RDC — Validation de votre compte\n\nBonjour ${nom},\n\nVoici votre code de validation : ${code}\n\nCe code expire 15 minutes après sa création. Un renvoi ne prolonge pas sa validité. Ne le partagez avec personne.\n\nSi vous n'avez pas créé de compte, ignorez cet email.`;

  await sendSmtpMail({
    to: email,
    subject: 'School Manager RDC — Code de validation',
    html,
    text,
  });
}

/**
 * Envoie un email de notification d'absence aux parents/tuteurs d'un élève.
 */
export async function sendAbsenceNotification(opts: {
  parentEmail: string;
  parentNom: string;
  eleveNom: string;
  classe: string;
  ecoleNom: string;
  dateAbsence: string;
}): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1e3a5f; font-size: 22px; margin: 0;">School Manager RDC</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Notification d'absence</p>
      </div>
      <div style="background: #fef2f2; border-left: 4px solid #dc2626; border-radius: 12px; padding: 24px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 12px;">
          Bonjour ${opts.parentNom || 'Parent/Tuteur'},
        </p>
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">
          Nous vous informons que votre enfant <strong>${opts.eleveNom}</strong>,
          élève en classe de <strong>${opts.classe}</strong> à
          <strong>${opts.ecoleNom}</strong>, a été marqué
          <span style="color: #dc2626; font-weight: bold;">absent(e)</span> le
          <strong>${opts.dateAbsence}</strong>.
        </p>
        <div style="background: white; border-radius: 8px; padding: 14px; margin: 16px 0;">
          <p style="color: #64748b; font-size: 13px; margin: 0;">
            Si cette absence est justifiée, merci d'en informer l'école.
            Pour toute question, contactez l'administration scolaire.
          </p>
        </div>
      </div>
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
        Cet email a été envoyé automatiquement par School Manager RDC.
        Si vous recevez ce message par erreur, contactez l'école.
      </p>
    </div>
  `;

  await sendSmtpMail({
    to: opts.parentEmail,
    subject: `School Manager RDC — Absence de ${opts.eleveNom} le ${opts.dateAbsence}`,
    html,
  });
}

/**
 * Envoie un email de notification de présence aux parents/tuteurs d'un élève.
 */
export async function sendPresenceNotification(opts: {
  parentEmail: string;
  parentNom: string;
  eleveNom: string;
  classe: string;
  ecoleNom: string;
  datePresence: string;
  heurePresence: string;
  localisation?: string;
}): Promise<void> {
  const localisationInfo = opts.localisation
    ? `<p style="color: #64748b; font-size: 13px; margin: 8px 0 0;">📍 Localisation du scan : ${opts.localisation}</p>`
    : '';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1e3a5f; font-size: 22px; margin: 0;">School Manager RDC</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Notification de présence</p>
      </div>
      <div style="background: #f0fdf4; border-left: 4px solid #16a34a; border-radius: 12px; padding: 24px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 12px;">
          Bonjour ${opts.parentNom || 'Parent/Tuteur'},
        </p>
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">
          Nous vous informons que votre enfant <strong>${opts.eleveNom}</strong>,
          élève en classe de <strong>${opts.classe}</strong> à
          <strong>${opts.ecoleNom}</strong>, a été marqué
          <span style="color: #16a34a; font-weight: bold;">présent(e)</span> le
          <strong>${opts.datePresence}</strong> à <strong>${opts.heurePresence}</strong>.
        </p>
        ${localisationInfo}
        <div style="background: white; border-radius: 8px; padding: 14px; margin: 16px 0;">
          <p style="color: #64748b; font-size: 13px; margin: 0;">
            Cette notification confirme l'enregistrement de la présence de votre enfant via le scan de sa carte scolaire.
          </p>
        </div>
      </div>
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
        Cet email a été envoyé automatiquement par School Manager RDC.
      </p>
    </div>
  `;

  await sendSmtpMail({
    to: opts.parentEmail,
    subject: `School Manager RDC — Présence de ${opts.eleveNom} le ${opts.datePresence}`,
    html,
  });
}

/**
 * Envoie un email de notification aux coordinateurs quand une école soumet son dossier.
 */
export async function sendDocumentSubmissionEmail(opts: {
  to: string;
  coordinatorName: string;
  ecoleNom: string;
  docCount: number;
  coordName: string;
}): Promise<void> {

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1e3a5f; font-size: 22px; margin: 0;">School Manager RDC</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Nouveau dossier reçu</p>
      </div>
      <div style="background: #f0f9ff; border-left: 4px solid #2563eb; border-radius: 12px; padding: 24px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">
          Bonjour ${opts.coordinatorName || 'Coordonnateur'},
        </p>
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">
          L'école <strong>${opts.ecoleNom}</strong> a soumis son dossier de documents officiels
          (${opts.docCount} document${opts.docCount > 1 ? 's' : ''}) pour vérification.
        </p>
        <div style="background: white; border-radius: 8px; padding: 14px; margin: 16px 0;">
          <p style="color: #64748b; font-size: 13px; margin: 0;">
            Le dossier est désormais <strong>en attente de vérification</strong>.
            Connectez-vous à votre espace pour consulter et traiter les documents soumis.
          </p>
        </div>
        <a href="${process.env.NEXT_PUBLIC_APP_URL || ''}/coordination-sous-provinciale"
           style="display: inline-block; background: #2563eb; color: white; text-decoration: none;
                  padding: 12px 28px; border-radius: 9999px; font-size: 14px; font-weight: 600; margin-top: 8px;">
          Consulter le dossier
        </a>
      </div>
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
        Cet email a été envoyé automatiquement par School Manager RDC.
      </p>
    </div>
  `;

  const text = `School Manager RDC — Dossier reçu\n\nBonjour ${opts.coordinatorName || 'Coordonnateur'},\n\nL'école ${opts.ecoleNom} a soumis son dossier de documents officiels (${opts.docCount} document${opts.docCount > 1 ? 's' : ''}) pour vérification.\n\nLe dossier est désormais en attente de vérification. Connectez-vous à votre espace pour le consulter.`;

  await sendSmtpMail({
    to: opts.to,
    subject: `School Manager RDC — Dossier reçu : ${opts.ecoleNom}`,
    html,
    text,
  });
}

/**
 * Envoie un email de rappel de saisie des cotes à un enseignant.
 */
export async function sendRappelCote(
  email: string,
  nom: string,
  periode: string,
  anneeScolaire: string,
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1e3a5f; font-size: 22px; margin: 0;">School Manager RDC</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Rappel de saisie des cotes</p>
      </div>
      <div style="background: #f8fafc; border-radius: 12px; padding: 24px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">Bonjour ${nom},</p>
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">
          Nous vous rappelons que la saisie des cotes pour la période
          <strong>${periode}</strong> de l'année scolaire
          <strong>${anneeScolaire}</strong> n'a pas encore été effectuée.
        </p>
        <div style="background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="color: #92400e; font-size: 14px; margin: 0;">
            ⚠ Merci de vous connecter à votre espace School Manager RDC et de procéder à la saisie
            des cotes de vos élèves dans les meilleurs délais.
          </p>
        </div>
        <a href="${process.env.NEXT_PUBLIC_APP_URL || ''}/cahier-de-cote"
           style="display: inline-block; background: #2563eb; color: white; text-decoration: none;
                  padding: 12px 28px; border-radius: 9999px; font-size: 14px; font-weight: 600; margin-top: 8px;">
          Accéder au Cahier de cote
        </a>
      </div>
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
        Cet email est un rappel automatique. Si vous avez déjà saisi vos cotes, ignorez ce message.
      </p>
    </div>
  `;

  await sendSmtpMail({
    to: email,
    subject: `School Manager RDC — Rappel : saisie des cotes ${periode}`,
    html,
  });
}

/**
 * Invitation d'un administrateur : lien sécurisé pour confirmer son adresse
 * Gmail, définir son mot de passe et sa photo de profil.
 */
export async function sendAdminInvitation(opts: {
  email: string;
  nom: string;
  lien: string;
  expireLe: Date;
}): Promise<void> {
  const safeNom = opts.nom.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const expire = opts.expireLe.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1e3a5f; font-size: 22px; margin: 0;">School Manager RDC</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Invitation administrateur</p>
      </div>
      <div style="background: #f8fafc; border-radius: 12px; padding: 24px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 16px;">Bonjour ${safeNom},</p>
        <p style="color: #334155; font-size: 15px; margin: 0 0 20px;">
          Le Super Administrateur de School Manager RDC vous a créé un compte administrateur.
          Confirmez votre adresse, définissez votre mot de passe et ajoutez votre photo de profil.
        </p>
        <div style="text-align: center;">
          <a href="${opts.lien}"
             style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none;
                    padding: 12px 28px; border-radius: 9999px; font-size: 14px; font-weight: 600;">
            Finaliser mon inscription
          </a>
        </div>
        <p style="color: #64748b; font-size: 13px; margin: 20px 0 0;">
          Ce lien est valable jusqu'au ${expire} et ne peut être utilisé qu'une seule fois.
          Si vous n'êtes pas concerné, ignorez cet email.
        </p>
      </div>
    </div>
  `;

  const text = `School Manager RDC — Invitation administrateur\n\nBonjour ${opts.nom},\n\nFinalisez votre inscription : ${opts.lien}\n\nCe lien est valable jusqu'au ${expire}.`;

  await sendSmtpMail({
    to: opts.email,
    subject: 'School Manager RDC — Invitation administrateur',
    html,
    text,
  });
}
