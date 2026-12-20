import { useEffect, useRef, useState } from 'react'
import { Box, Checkbox, CircularProgress, FormControlLabel, InputAdornment, Link, Stack, TextField, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { EMBER_WEB_URL, emberAuth } from '../app/container'
import { UserFacingError } from '../core/userMessages'

/** How long typing has to pause before the key is checked; a paste is checked at once. */
const CHECK_AFTER_TYPING_MS = 400

type Status =
  | { kind: 'empty' }
  | { kind: 'checking' }
  | { kind: 'accepted'; username?: string }
  | { kind: 'failed'; message: string }

export interface EmberApiKeyFieldProps {
  /** The dialog is open: the kept key is checked again each time, to name its account. */
  open: boolean
  /** EMBER-DANDI accepted the key (true), or the field was cleared (false). */
  onSignedInChange: (signedIn: boolean) => void
}

/**
 * The researcher's EMBER-DANDI API key, as in Neurosift and NWB GUIDE: pasted here, checked with
 * EMBER-DANDI as soon as it is pasted (or typing pauses), and kept once EMBER accepts it. There is
 * no Login button: the light at the end of the field says whether EMBER accepted the key.
 */
export default function EmberApiKeyField({ open, onSignedInChange }: EmberApiKeyFieldProps) {
  const { t } = useTranslation('landingPage')
  const [key, setKey] = useState(() => emberAuth.getToken() ?? '')
  const [remember, setRemember] = useState(true)
  const [status, setStatus] = useState<Status>(() => (emberAuth.isConnected() ? { kind: 'accepted' } : { kind: 'empty' }))
  // Only the latest check may set the status: an earlier, slower answer is dropped.
  const latest = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const check = (value: string, keep: boolean) => {
    clearTimeout(timer.current)
    const n = ++latest.current
    if (!value.trim()) {
      emberAuth.disconnect()
      setStatus({ kind: 'empty' })
      onSignedInChange(false)
      return
    }
    setStatus({ kind: 'checking' })
    emberAuth.connect(value, keep).then(
      (account) => {
        if (n !== latest.current) return
        setStatus({ kind: 'accepted', username: account.username })
        onSignedInChange(true)
      },
      (err: unknown) => {
        if (n !== latest.current) return
        console.error('EMBER-DANDI did not accept the API key', err instanceof UserFacingError ? err.details : err)
        setStatus({ kind: 'failed', message: err instanceof Error ? err.message : String(err) })
      },
    )
  }

  // On opening with a kept key: ask EMBER whose it is (and that it still holds).
  useEffect(() => {
    if (!open || !emberAuth.isConnected()) return
    const n = ++latest.current
    emberAuth.getAccount().then(
      (account) => { if (n === latest.current) setStatus({ kind: 'accepted', username: account.username }) },
      () => { /* unreachable now: it was accepted before, so leave it shown as accepted */ },
    )
  }, [open])

  useEffect(() => () => clearTimeout(timer.current), [])

  const text = { fontFamily: 'Inter, sans-serif', fontSize: '12px', lineHeight: '16px' }
  const light = status.kind === 'accepted' ? 'success.main' : status.kind === 'failed' ? 'error.main' : null

  return (
    <Stack sx={{ gap: 1 }}>
      <Typography sx={{ ...text, color: '#FFFFFFB3' }}>
        {t('loginDialog.emberKeyHelpBefore')}
        <Link href={EMBER_WEB_URL} target="_blank" rel="noopener noreferrer" sx={{ ...text, color: '#FFFFFF', verticalAlign: 'baseline' }}>
          {t('loginDialog.emberKeyHelpLink')}
        </Link>
        {t('loginDialog.emberKeyHelpAfter')}
      </Typography>
      <TextField
        type="password"
        size="small"
        value={key}
        onChange={(e) => {
          setKey(e.target.value)
          const pasted = (e.nativeEvent as InputEvent).inputType === 'insertFromPaste'
          clearTimeout(timer.current)
          if (pasted) check(e.target.value, remember)
          else timer.current = setTimeout(() => check(e.target.value, remember), CHECK_AFTER_TYPING_MS)
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') check(key, remember) }}
        placeholder={t('loginDialog.emberKeyPlaceholder')}
        autoComplete="off"
        slotProps={{
          htmlInput: { 'aria-label': t('loginDialog.emberKeyLabel'), spellCheck: false, style: { ...text, padding: '6px 8px' } },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {status.kind === 'checking' ? (
                  <CircularProgress size={10} aria-label={t('loginDialog.emberChecking')} />
                ) : light ? (
                  <Box
                    role="img"
                    aria-label={t(status.kind === 'accepted' ? 'loginDialog.emberKeyAccepted' : 'loginDialog.emberKeyNotAccepted')}
                    sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: light, boxShadow: (th) => `0 0 6px ${th.palette[status.kind === 'accepted' ? 'success' : 'error'].main}` }}
                  />
                ) : null}
              </InputAdornment>
            ),
          },
        }}
        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0 } }}
      />
      {status.kind === 'accepted' && (
        <Typography sx={{ ...text, color: 'success.main' }}>
          {status.username ? t('loginDialog.emberKeyAcceptedAs', { username: status.username }) : t('loginDialog.emberKeyAccepted')}
        </Typography>
      )}
      {status.kind === 'checking' && <Typography sx={{ ...text, color: '#FFFFFFB3' }}>{t('loginDialog.emberChecking')}</Typography>}
      {status.kind === 'failed' && <Typography sx={{ ...text, color: 'error.main' }}>{status.message}</Typography>}
      <FormControlLabel
        control={(
          <Checkbox
            size="small"
            checked={remember}
            onChange={(e) => {
              setRemember(e.target.checked)
              // Moves a kept key between this browser and this tab.
              if (emberAuth.isConnected()) check(key, e.target.checked)
            }}
            sx={{ p: 0.5 }}
          />
        )}
        label={<Typography sx={{ ...text, color: '#FFFFFFB3' }}>{t('loginDialog.emberRemember')}</Typography>}
        sx={{ ml: -0.5 }}
      />
    </Stack>
  )
}
