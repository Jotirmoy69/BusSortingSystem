import React, { useState } from "react";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Heading } from "@astryxdesign/core/Heading";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Slider } from "@astryxdesign/core/Slider";
import { TextInput } from "@astryxdesign/core/TextInput";

function inputLabel({ ariaLabel, title, name, placeholder }) {
  return ariaLabel || title || name?.replace(/[-_]/g, " ") || placeholder || "Input";
}

export function AstryxHeading({ level, children, ...props }) {
  return <Heading level={level} {...props}>{children}</Heading>;
}

export function AstryxInput({
  type = "text",
  value,
  defaultValue,
  checked,
  defaultChecked,
  onChange,
  className,
  style,
  disabled,
  readOnly,
  required,
  name,
  accept,
  multiple,
  min,
  max,
  step,
  "aria-label": ariaLabel,
  title,
  placeholder,
  ...props
}) {
  const [localValue, setLocalValue] = useState(defaultValue ?? "");
  const [selectedFile, setSelectedFile] = useState(null);
  const currentValue = value ?? localValue;
  const label = inputLabel({ ariaLabel, title, name, placeholder });
  const common = {
    label,
    isLabelHidden: true,
    placeholder,
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    htmlName: name,
    controlClassName: className,
    controlStyle: style,
    ...props,
  };

  if (type === "checkbox") {
    return (
      <CheckboxInput
        {...common}
        value={checked ?? defaultChecked ?? false}
        onChange={(next, event) => onChange?.({ ...event, target: { ...event.target, checked: next } })}
      />
    );
  }

  if (type === "file") {
    return (
      <FileInput
        {...common}
        accept={accept}
        isMultiple={multiple}
        value={selectedFile}
        onChange={(files) => {
          setSelectedFile(files);
          const list = files == null ? [] : Array.isArray(files) ? files : [files];
          onChange?.({ target: { files: list } });
        }}
      />
    );
  }

  if (type === "range") {
    return (
      <Slider
        {...common}
        min={Number(min ?? 0)}
        max={Number(max ?? 100)}
        step={Number(step ?? 1)}
        value={Number(currentValue ?? min ?? 0)}
        onChange={(next) => {
          if (value == null) setLocalValue(String(next));
          onChange?.({ target: { value: String(next) } });
        }}
      />
    );
  }

  if (type === "number") {
    const numericValue = currentValue === "" ? null : Number(currentValue);
    return (
      <NumberInput
        {...common}
        min={min == null ? undefined : Number(min)}
        max={max == null ? undefined : Number(max)}
        step={step == null ? undefined : Number(step)}
        value={numericValue}
        onChange={(next) => {
          if (value == null) setLocalValue(String(next));
          onChange?.({ target: { value: String(next) } });
        }}
      />
    );
  }

  return (
    <TextInput
      {...common}
      type={type === "search" || type === "email" || type === "password" || type === "tel" || type === "url" ? type : "text"}
      value={String(currentValue ?? "")}
      onChange={(next, event) => {
        if (value == null) setLocalValue(next);
        onChange?.({ ...event, target: { ...event.target, value: next } });
      }}
    />
  );
}

export function AstryxSelect({ children, value, defaultValue, onChange, className, style, disabled, required, name, "aria-label": ariaLabel, title, ...props }) {
  const options = React.Children.toArray(children)
    .filter((child) => React.isValidElement(child) && child.type === "option")
    .map((child) => ({
      value: String(child.props.value ?? child.props.children),
      label: child.props.children,
      disabled: child.props.disabled,
    }));
  const [localValue, setLocalValue] = useState(defaultValue == null ? null : String(defaultValue));
  const currentValue = value == null ? localValue : String(value);

  return (
    <Selector
      label={ariaLabel || title || name?.replace(/[-_]/g, " ") || "Choose an option"}
      isLabelHidden
      options={options}
      value={currentValue}
      onChange={(next) => {
        setLocalValue(next);
        onChange?.({ target: { value: next } });
      }}
      isDisabled={disabled}
      isRequired={required}
      htmlName={name}
      controlClassName={className}
      controlStyle={style}
      {...props}
    />
  );
}
