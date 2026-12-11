import { Database, Info, Keyboard, Monitor, Moon, Palette, SlidersHorizontal, Smartphone, Sun, Trash2, Download } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cx } from '../../lib/cx.js'
import { ANSWER_LANGUAGES, answerLanguage, answerLocale, ENGINES, isEngineAvailable } from '../../lib/engines.js'
import { downloadJson } from '../../lib/export.js'
import { isJurisdictionAvailable, JURISDICTIONS, sanitizeJurisdictions } from '../../lib/jurisdictions.js'
import { clearAllLocalData } from '../../lib/localData.js'
import { SHORTCUTS } from '../../lib/platform.js'
import { stopGeneration } from '../../hooks/useChat.js'
import { useInstall } from '../../hooks/useInstall.js'
import { useConversations } from '../../stores/conversations.store.js'
import { useLibrary } from '../../stores/library.store.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { toast } from '../../stores/toast.store.js'
import { useUi } from '../../stores/ui.store.js'
import { useT } from '../../lib/i18n.js'
import Button from '../ui/Button.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import CountryFlag from '../ui/CountryFlag.jsx'
import Dialog from '../ui/Dialog.jsx'
import LanguageSelect from '../ui/LanguageSelect.jsx'
import Tabs from '../ui/Tabs.jsx'

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'

const TABS = [
  { id: 'general', label: 'Général', icon: Palette },
  { id: 'personalization', label: 'Personnalisation', icon: SlidersHorizontal },
  { id: 'data', label: 'Données', icon: Database },
  { id: 'shortcuts', label: 'Raccourcis', icon: Keyboard },
  { id: 'about', label: 'À propos', icon: Info },
]

const THEMES = [
  { id: 'light', label: 'Clair', icon: Sun },
  { id: 'dark', label: 'Sombre', icon: Moon },
  { id: 'system', label: 'Système', icon: Monitor },
]

function Row({ label, description, htmlFor, children }) {
  return (
    <div className="flex flex-col gap-2 border-b border-line py-4 first:pt-0 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium text-fg">{label}</label>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Select({ id, value, onChange, options }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="field w-full sm:w-56"
    >
      {options.map(([optionValue, optionLabel]) => (
        <option key={optionValue} value={optionValue}>{optionLabel}</option>
      ))}
    </select>
  )
}

function Switch({ id, label, checked, onChange }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 rounded-full transition-colors',
        checked ? 'bg-primary' : 'bg-line-strong',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 size-5 rounded-full bg-white transition-transform',
          checked ? 'translate-x-5.5' : 'translate-x-0.5',
        )}
      />
    </button>
  )
}

function GeneralSettings() {
  const t = useT()
  const theme = usePreferences((state) => state.theme)
  const fontScale = usePreferences((state) => state.fontScale)
  const setPreference = usePreferences((state) => state.setPreference)
  const install = useInstall()

  return (
    <div>
      <Row label={t('Langue de l’interface')} description={t('Choisissez la langue de l’interface.')}>
        <LanguageSelect compact />
      </Row>
      <Row label={t('Thème')} description={t('Le thème système suit le réglage de votre appareil.')}>
        <div role="radiogroup" aria-label={t('Thème')} className="flex rounded-xl bg-surface-2 p-1">
          {THEMES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={theme === id}
              onClick={() => setPreference('theme', id)}
              className={cx(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors',
                theme === id ? 'bg-surface font-medium text-fg ' : 'text-fg-muted hover:text-fg',
              )}
            >
              <Icon size={15} aria-hidden="true" /> {t(label)}
            </button>
          ))}
        </div>
      </Row>
      <Row label={t('Taille du texte')} htmlFor="jp-font-scale">
        <Select
          id="jp-font-scale"
          value={fontScale}
          onChange={(value) => setPreference('fontScale', value)}
          options={['sm', 'md', 'lg', 'xl'].map((value, index) => [value, t(['Petite', 'Normale', 'Grande', 'Très grande'][index])])}
        />
      </Row>
      {install && (
        <Row label={t('Installer l’application')} description={t('JuriPredict s’ouvrira depuis votre écran d’accueil, comme une application.')}>
          <Button
            size="sm"
            onClick={() => {
              useUi.getState().setSettingsOpen(false)
              install()
            }}
          >
            <Smartphone size={15} aria-hidden="true" /> {t('Installer')}
          </Button>
        </Row>
      )}
    </div>
  )
}

function JurisdictionChoices() {
  const t = useT()
  const selected = sanitizeJurisdictions(usePreferences((state) => state.jurisdictions))
  const setPreference = usePreferences((state) => state.setPreference)

  function toggle(code) {
    const next = selected.includes(code) ? selected.filter((item) => item !== code) : [...selected, code]
    // At least one jurisdiction stays selected.
    if (next.length) setPreference('jurisdictions', next)
  }

  return (
    <fieldset className="border-b border-line py-4">
      <legend className="float-left text-sm font-medium text-fg">{t('Juridictions')}</legend>
      <div className="clear-both grid gap-2 pt-2 sm:grid-cols-2">
        {JURISDICTIONS.map(({ code, label }) => {
          const available = isJurisdictionAvailable(code)
          return (
            <label key={code} className={cx('flex items-center gap-2 text-sm', available ? 'text-fg' : 'text-fg-subtle')}>
              <input
                type="checkbox"
                checked={selected.includes(code)}
                disabled={!available}
                onChange={() => toggle(code)}
                className="size-4 accent-(--jp-primary)"
              />
              <CountryFlag code={code} />
              {t(label)}
              {!available && <span className="text-xs">· {t('Bientôt disponible')}</span>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function PersonalizationSettings() {
  const t = useT()
  const responseLanguage = usePreferences((state) => answerLocale(state.responseLanguage))
  const engine = usePreferences((state) => state.engine)
  const ephemeralPersonalization = usePreferences((state) => state.ephemeralPersonalization ?? true)
  const style = usePreferences((state) => state.style)
  const audience = usePreferences((state) => state.audience)
  const setPreference = usePreferences((state) => state.setPreference)
  // Modes not deployed are left out rather than shown as « bientôt » (the current
  // one stays listed so the select never shows a value it does not offer).
  const languageCode = answerLanguage(responseLanguage).code
  const engines = ENGINES.filter(({ id }) => id === engine || isEngineAvailable(id, languageCode))
  const standardListed = engines.some(({ id }) => id === 'pretrained')

  return (
    <div>
      <p className="mb-4 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">
        {t('Ces préférences accompagnent chaque question. Leur effet peut varier selon les réponses.')}
      </p>
      <Row label={t('Langue des réponses')} htmlFor="jp-response-language">
        <Select
          id="jp-response-language"
          value={responseLanguage}
          onChange={(value) => setPreference('responseLanguage', value)}
          options={ANSWER_LANGUAGES.map(({ locale, label }) => [locale, label])}
        />
      </Row>
      <Row
        label={t('Formule')}
        description={standardListed
          ? t('Pro cite la Constitution et le Code pénal haïtiens ; Standard répond sans sources.')
          : t('Pro cite la Constitution et le Code pénal haïtiens.')}
        htmlFor="jp-engine"
      >
        <Select
          id="jp-engine"
          value={engine}
          onChange={(value) => setPreference('engine', value)}
          options={engines.map(({ id, label }) => [id, t(label)])}
        />
      </Row>
      <JurisdictionChoices />
      <Row
        label={t('Conversations éphémères')}
        description={t('Applique aussi votre style et votre profil aux conversations éphémères.')}
        htmlFor="jp-ephemeral-personalization"
      >
        <Switch
          id="jp-ephemeral-personalization"
          label={t('Conversations éphémères')}
          checked={ephemeralPersonalization}
          onChange={(value) => setPreference('ephemeralPersonalization', value)}
        />
      </Row>
      <Row label={t('Style d’explication')} htmlFor="jp-style">
        <Select
          id="jp-style"
          value={style}
          onChange={(value) => setPreference('style', value)}
          options={[['accessible', t('Accessible')], ['formal', t('Juridique et formel')], ['concise', t('Concis')]]}
        />
      </Row>
      <Row label={t('Votre profil')} description={t('Adapte le niveau de détail juridique.')} htmlFor="jp-audience">
        <Select
          id="jp-audience"
          value={audience}
          onChange={(value) => setPreference('audience', value)}
          options={[['general', t('Grand public')], ['student', t('Étudiant·e en droit')], ['professional', t('Professionnel·le du droit')]]}
        />
      </Row>
    </div>
  )
}

function DataSettings() {
  const t = useT()
  const navigate = useNavigate()
  const history = usePreferences((state) => state.history)
  const setPreference = usePreferences((state) => state.setPreference)
  const allConversations = useConversations((state) => state.conversations)
  const conversations = allConversations.filter(({ ephemeral }) => !ephemeral)
  const clearConversations = useConversations((state) => state.clearConversations)
  const setSettingsOpen = useUi((state) => state.setSettingsOpen)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearAllOpen, setClearAllOpen] = useState(false)

  return (
    <div>
      <p className="mb-2 rounded-xl border border-line bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">
        {t('Vos conversations, vos enregistrements et vos préférences restent dans ce navigateur. Elles ne sont pas synchronisées et peuvent être effacées à tout moment. Évitez d’y enregistrer des documents confidentiels.')}
      </p>
      <Row
        label={t('Enregistrer l’historique')}
        description={t('Conserve vos conversations dans ce navigateur. Désactivé, elles sont effacées du stockage local.')}
        htmlFor="jp-history"
      >
        <Switch id="jp-history" label={t('Enregistrer l’historique')} checked={history} onChange={(value) => setPreference('history', value)} />
      </Row>
      <Row label={t('Exporter mes données')} description={t('Conversations, enregistrements et préférences au format JSON.')}>
        <Button
          size="sm"
          onClick={() => {
            const { setPreference: _setPreference, ...preferences } = usePreferences.getState()
            downloadJson({ conversations, library: useLibrary.getState().items, preferences }, 'juripredict-export.json')
          }}
        >
          <Download size={15} aria-hidden="true" /> {t('Exporter')}
        </Button>
      </Row>
      <Row label={t('Supprimer toutes les conversations')} description={`${conversations.length} ${conversations.length > 1 ? t('conversations') : t('conversation')} ${t('sur cet appareil.')}`}>
        <Button size="sm" className="text-danger" disabled={!conversations.length} onClick={() => setConfirmOpen(true)}>
          <Trash2 size={15} aria-hidden="true" /> {t('Tout supprimer')}
        </Button>
      </Row>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        danger
        title={t('Supprimer toutes les conversations ?')}
        description={t('Toutes les conversations enregistrées dans ce navigateur, archives comprises, seront définitivement supprimées.')}
        confirmLabel={t('Tout supprimer')}
        onConfirm={() => {
          conversations.forEach(({ id }) => stopGeneration(id))
          clearConversations()
          setSettingsOpen(false)
          navigate('/assistant')
          toast({ tone: 'success', title: t('Historique supprimé') })
        }}
      />
      <Row
        label={t('Effacer toutes mes données locales')}
        description={t('Conversations, enregistrements, préférences et profil en attente, sur cet appareil uniquement.')}
      >
        <Button size="sm" className="text-danger" onClick={() => setClearAllOpen(true)}>
          <Trash2 size={15} aria-hidden="true" /> {t('Tout effacer')}
        </Button>
      </Row>
      <ConfirmDialog
        open={clearAllOpen}
        onClose={() => setClearAllOpen(false)}
        danger
        title={t('Effacer toutes vos données locales ?')}
        description={t('Cette action supprime de ce navigateur vos conversations, vos enregistrements, vos préférences et votre profil en attente. Elle ne supprime rien sur votre compte ni sur le serveur.')}
        confirmLabel={t('Tout effacer')}
        onConfirm={() => {
          allConversations.forEach(({ id }) => stopGeneration(id))
          clearAllLocalData()
          setSettingsOpen(false)
          navigate('/assistant')
          toast({ tone: 'success', title: t('Données locales effacées') })
        }}
      />
    </div>
  )
}

function ShortcutSettings() {
  const t = useT()
  const shortcuts = [
    ['Rechercher dans les conversations', SHORTCUTS.search],
    ['Nouvelle conversation', SHORTCUTS.newConversation],
    ['Afficher ou masquer la barre latérale', SHORTCUTS.toggleSidebar],
    ['Envoyer le message', 'Entrée'],
    ['Aller à la ligne', 'Maj Entrée'],
    ['Fermer un menu ou une fenêtre', 'Échap'],
  ]
  return (
    <dl>
      {shortcuts.map(([label, keys]) => (
        <div key={label} className="flex items-center justify-between gap-4 border-b border-line py-3 text-sm last:border-0">
          <dt className="text-fg">{t(label)}</dt>
          <dd><kbd className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-sans text-xs text-fg-muted">{keys}</kbd></dd>
        </div>
      ))}
    </dl>
  )
}

function AboutSettings({ onNavigate }) {
  const t = useT()
  return (
    <div className="space-y-4 text-sm leading-relaxed text-fg-muted">
      <p>
        <strong className="text-fg">JuriPredict AI</strong>
        {/* 0.0.0 is the package placeholder, not a published version. */}
        {APP_VERSION !== '0.0.0' && ` · version ${APP_VERSION}`}
      </p>
      <p>
        {t('JuriPredict est un outil d’information et d’aide à la recherche juridique. Ses réponses peuvent contenir des erreurs ou être incomplètes : elles ne constituent pas un avis juridique et ne remplacent ni un avocat ni une juridiction compétente.')}
      </p>
      <p>
        {t('Les conversations et préférences sont conservées dans ce navigateur ; elles ne sont pas synchronisées avec votre compte.')}
      </p>
      <Link to="/ressources" onClick={onNavigate} className="inline-block font-medium text-link hover:underline">
        {t('Sources juridiques officielles')}
      </Link>
    </div>
  )
}

export default function SettingsDialog() {
  const t = useT()
  const open = useUi((state) => state.settingsOpen)
  const setSettingsOpen = useUi((state) => state.setSettingsOpen)
  const tab = useUi((state) => state.settingsTab)
  const setTab = useUi((state) => state.setSettingsTab)
  const close = () => setSettingsOpen(false)

  return (
    <Dialog open={open} onClose={close} title={t('Paramètres')} size="lg" className="sm:h-[min(85dvh,34rem)]" bodyClassName="flex flex-col">
      <Tabs tabs={TABS.map((item) => ({ ...item, label: t(item.label) }))} value={tab} onChange={setTab} label={t('Sections des paramètres')} orientation="vertical">
        {tab === 'general' && <GeneralSettings />}
        {tab === 'personalization' && <PersonalizationSettings />}
        {tab === 'data' && <DataSettings />}
        {tab === 'shortcuts' && <ShortcutSettings />}
        {tab === 'about' && <AboutSettings onNavigate={close} />}
      </Tabs>
    </Dialog>
  )
}
