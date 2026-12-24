import * as stylex from '@stylexjs/stylex'
import { useId, type ReactNode } from 'react'
import { colour, motion, radius, screen, size, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  field: { display: 'grid', gap: space.xs, minWidth: 0 },
  label: { fontSize: text.body, fontWeight: weight.strong, color: colour.text },
  hint: { fontSize: text.small, color: colour.textFaint },
  input: {
    width: '100%',
    minHeight: { default: size.control, [screen.phone]: size.touch },
    paddingInline: space.md,
    backgroundColor: colour.canvas,
    color: colour.text,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: { default: colour.lineStrong, ':focus': colour.brand },
    borderRadius: radius.control,
    fontSize: { default: text.body, [screen.phone]: text.field },
    outlineOffset: '-1px',
    transitionProperty: 'border-color',
    transitionDuration: motion.quick,
  },
  area: { minHeight: '200px', paddingBlock: space.sm, lineHeight: 1.6, resize: 'vertical' },
})

interface FieldProps {
  name: string
  label: string
  hint?: string
  startValue?: string
}

function Field({ label, hint, id, children }: { label: string; hint?: string; id: string; children: ReactNode }) {
  return (
    <div {...stylex.props(styles.field)}>
      <label htmlFor={id} {...stylex.props(styles.label)}>
        {label}
      </label>
      {children}
      {hint && (
        <span id={`${id}-hint`} {...stylex.props(styles.hint)}>
          {hint}
        </span>
      )}
    </div>
  )
}

function useFieldProps({ name, hint, startValue = '' }: Omit<FieldProps, 'label'>) {
  const id = useId()
  return { id, name, defaultValue: startValue, 'aria-describedby': hint ? `${id}-hint` : undefined }
}

interface TextFieldProps extends FieldProps {
  type?: 'text' | 'email'
  isOptional?: boolean
  maxLetters?: number
}

export function TextField({ label, type = 'text', isOptional = false, maxLetters, ...field }: TextFieldProps) {
  const props = useFieldProps(field)
  return (
    <Field label={label} hint={field.hint} id={props.id}>
      <input {...props} type={type} required={!isOptional} maxLength={maxLetters} {...stylex.props(styles.input)} />
    </Field>
  )
}

export function TextAreaField({ label, maxLetters, ...field }: FieldProps & { maxLetters?: number }) {
  const props = useFieldProps(field)
  return (
    <Field label={label} hint={field.hint} id={props.id}>
      <textarea {...props} maxLength={maxLetters} {...stylex.props(styles.input, styles.area)} />
    </Field>
  )
}

export interface Choice {
  value: string
  label: string
}

export function SelectField({ label, choices, ...field }: FieldProps & { choices: Choice[] }) {
  const props = useFieldProps({ ...field, startValue: field.startValue ?? choices[0]?.value })
  return (
    <Field label={label} hint={field.hint} id={props.id}>
      <select {...props} {...stylex.props(styles.input)}>
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </Field>
  )
}
