import {
	Children,
	cloneElement,
	isValidElement,
	useRef,
	useState,
	type ComponentProps,
	type CSSProperties,
	type HTMLAttributes,
	type ReactElement,
	type ReactNode,
} from 'react';
import { Form, Tooltip } from '@douyinfe/semi-ui';
import { Dialog, type ConfirmDialogProps, type DialogWidth } from './dialog.js';
import { text as copy } from './core/locales/index.js';
type FormApi<Values extends Record<string, unknown>> = Parameters<
	NonNullable<ComponentProps<typeof Form<Values>>['getFormApi']>
>[0];
/** Props of `FormDialog`. */
export interface FormDialogProps<Values extends Record<string, unknown>> extends Omit<
	ConfirmDialogProps,
	'children' | 'onOk' | 'closeOnly'
> {
	/** Semi `Form.*` fields. Group related fields with `FormRow`; other fields take the full width. */
	children: ReactNode;
	/** Initial form values. */
	initValues?: Partial<Values>;
	/**
	 * Called with the validated values after the form passes validation. Behaves like `ConfirmDialogProps.onOk`:
	 * a promise shows loading, a rejection is reported with `notify.error`, and success closes the dialog.
	 * When validation fails the dialog stays open; invalid fields turn red and show their message in a tooltip.
	 */
	onSubmit: (values: Values) => unknown;
	/**
	 * Semi Form layout and validation props. FormDialog owns the values lifecycle (`initValues`, `getFormApi`,
	 * `children`). Defaults: left labels and an 80px label width.
	 */
	formProps?: Pick<
		ComponentProps<typeof Form>,
		| 'labelPosition'
		| 'labelWidth'
		| 'labelAlign'
		| 'layout'
		| 'showValidateIcon'
		| 'disabled'
		| 'trigger'
		| 'stopValidateWithError'
		| 'autoScrollToError'
		| 'extraTextPosition'
		| 'className'
		| 'style'
		| 'id'
	>;
}
/** Props of `FormRow`. Native attributes, `className` and `style` go on the row element. */
export interface FormRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	/** Two or three Semi `Form.*` fields shown in equal columns. */
	children: ReactNode;
}
/**
 * Place two or three related fields side by side in equal columns.
 * Throws `TypeError` for any other number of fields.
 */
export function FormRow({ children, className, style, ...rest }: FormRowProps) {
	const columns = Children.toArray(children).length;
	if (columns < 2 || columns > 3) throw new TypeError('FormRow takes 2 or 3 fields, received ' + columns);
	return (
		<div
			{...rest}
			className={['axc-form-row', className].filter(Boolean).join(' ')}
			style={{ gridTemplateColumns: 'repeat(' + columns + ', minmax(0, 1fr))', ...style }}
		>
			{children}
		</div>
	);
}
/** Props FormDialog reads from a Semi `Form.*` field element. */
interface FieldElementProps {
	field?: string;
	id?: string;
	label?: ReactNode | LabelObject;
	rules?: readonly { required?: boolean }[];
	required?: boolean;
	noErrorMessage?: boolean;
	style?: CSSProperties;
}
/** Fields whose control keeps its natural size instead of filling the column. */
const naturalWidth: readonly unknown[] = [Form.Switch, Form.Checkbox, Form.CheckboxGroup, Form.RadioGroup, Form.Radio];
/** Semi's object form of a field label. */
interface LabelObject {
	text?: ReactNode;
	[key: string]: unknown;
}
const isLabelObject = (label: FieldElementProps['label']): label is LabelObject =>
	typeof label === 'object' && label !== null && !isValidElement(label) && !(Symbol.iterator in label);
/**
 * Errors never add height: the field hides Semi's message row, a required field gets a red `*` before its label,
 * and an invalid field shows its message in a tooltip while Semi marks the control red.
 */
function decorate(child: ReactNode, errors: Record<string, unknown> | undefined): ReactNode {
	if (!isValidElement<FieldElementProps & FormRowProps>(child)) return child;
	if (child.type === FormRow)
		return cloneElement(child, { children: Children.map(child.props.children, (item) => decorate(item, errors)) });
	const { field, label, rules, required } = child.props;
	if (field === undefined) return child;
	const text = isLabelObject(label) ? label.text : label;
	const marked = required ?? rules?.some((rule) => rule.required) ?? false;
	const error = errors?.[field];
	const message = Array.isArray(error) ? error.join(copy.separator) : typeof error === 'string' ? error : undefined;
	const control = cloneElement(child as ReactElement<FieldElementProps>, {
		noErrorMessage: true,
		// Inputs, selects and pickers fill their column so fields in a row line up.
		style: naturalWidth.includes(child.type) ? child.props.style : { width: '100%', ...child.props.style },
		label: {
			...(isLabelObject(label) ? label : {}),
			required: false,
			text: (
				<>
					{marked && (
						<span className="axc-form-required" aria-hidden="true">
							*
						</span>
					)}
					{text ?? field}
				</>
			),
		},
	});
	return (
		<FieldHint key={field} message={message} errorId={`${child.props.id || field}-errormessage`}>
			{control}
		</FieldHint>
	);
}
/**
 * Shows `message` while the field is hovered or focused. Visibility is controlled here because Semi's Tooltip
 * binds its trigger once; the wrapper stays mounted so the field keeps focus when an error appears or clears.
 */
function FieldHint({ message, errorId, children }: { message?: string; errorId: string; children: ReactNode }) {
	const [hovered, setHovered] = useState(false),
		[focused, setFocused] = useState(false);
	return (
		<Tooltip content={message} trigger="custom" visible={!!message && (hovered || focused)}>
			<div
				className="axc-form-field"
				// Semi 2.79 uses child.tabIndex || 0 even for custom triggers; -1 survives that fallback.
				tabIndex={-1}
				aria-describedby={undefined}
				onMouseEnter={() => setHovered(true)}
				onMouseLeave={() => setHovered(false)}
				onFocus={() => setFocused(true)}
				onBlur={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
				}}
			>
				{children}
				{message && (
					// Semi Form keeps aria-errormessage on the control when noErrorMessage hides its error row.
					<span id={errorId} className="axc-form-error">
						{message}
					</span>
				)}
			</div>
		</Tooltip>
	);
}
/** Number of columns in the widest row of the given form children. */
function widestRow(children: ReactNode): number {
	let widest = 1;
	for (const child of Children.toArray(children))
		if (isValidElement<FormRowProps>(child) && child.type === FormRow)
			widest = Math.max(widest, Children.toArray(child.props.children).length);
	return widest;
}
/**
 * Dialog with a Semi Form (left-aligned labels). The width follows the widest `FormRow`
 * (1 column small, 2 medium, 3 large) unless `width` is given.
 * Place rows and fields as direct children; rows inside fragments are not detected.
 */
export function FormDialog<Values extends Record<string, unknown>>({
	children,
	initValues,
	onSubmit,
	width,
	formProps,
	...dialog
}: FormDialogProps<Values>) {
	const api = useRef<FormApi<Values>>();
	const presets: DialogWidth[] = ['small', 'medium', 'large'];
	return (
		<Dialog
			{...dialog}
			width={width ?? presets[widestRow(children) - 1]}
			onOk={async () => {
				let values: Values;
				try {
					values = (await api.current!.validate()) as Values;
				} catch {
					// Semi rejects validate() only for field errors, which the form already marks; keep the dialog open.
					return false;
				}
				return onSubmit(values);
			}}
		>
			{dialog.open && (
				<Form
					labelPosition="left"
					labelWidth={80}
					{...formProps}
					initValues={initValues}
					getFormApi={(formApi) => {
						api.current = formApi;
					}}
				>
					{({ formState }) => Children.map(children, (child) => decorate(child, formState.errors))}
				</Form>
			)}
		</Dialog>
	);
}
