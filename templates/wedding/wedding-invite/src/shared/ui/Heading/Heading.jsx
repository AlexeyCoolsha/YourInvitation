function Heading({ as: Tag = 'h2', className, children, ...props }) {
  return (
    <Tag {...props} className={className}>
      {children}
    </Tag>
  );
}

export default Heading;
