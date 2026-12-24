export function TextInput(props) {
  return <input type="text" {...props} />;
}
export function Choice({ type, label, className, inputClassName, labelClassName, ...props }) {
  return (
    <label className={className}>
      <input className={inputClassName} type={type} {...props} />
      <span className={labelClassName}>{label}</span>
    </label>
  );
}
