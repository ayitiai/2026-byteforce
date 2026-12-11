import { useT } from '../../lib/i18n.js'
import Dialog from '../ui/Dialog.jsx'

/** How to install the app where the browser offers no button of its own. */
export default function InstallDialog({ open, onClose, guide }) {
  const t = useT()
  const steps = {
    'ios-safari': [
      t('Touchez le bouton Partager de Safari.'),
      t('Choisissez « Sur l’écran d’accueil ».'),
      t('Touchez « Ajouter ».'),
    ],
    'ios-other': [
      t('Touchez le bouton Partager de votre navigateur.'),
      t('Choisissez « Sur l’écran d’accueil ». Si ce choix est absent, ouvrez cette page dans Safari.'),
      t('Touchez « Ajouter ».'),
    ],
    android: [
      t('Ouvrez le menu de votre navigateur.'),
      t('Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'),
      t('Confirmez.'),
    ],
    'in-app': [
      t('Cette page est ouverte dans une autre application, qui ne permet pas l’installation.'),
      t('Ouvrez son menu et choisissez « Ouvrir dans le navigateur ».'),
      t('Dans le navigateur, revenez ici pour installer JuriPredict.'),
    ],
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('Installer JuriPredict')}
      description={t('JuriPredict s’ouvrira depuis votre écran d’accueil, comme une application.')}
    >
      <ol className="list-decimal space-y-3 pb-2 pl-5 text-sm leading-6 text-fg marker:font-semibold marker:text-link">
        {(steps[guide] ?? steps.android).map((step) => <li key={step} className="pl-1">{step}</li>)}
      </ol>
      <p className="border-t border-line pt-3 text-sm leading-6 text-fg-muted">
        {t('Les questions et la recherche demandent toujours une connexion à Internet.')}
      </p>
    </Dialog>
  )
}
