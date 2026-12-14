import React, { useState } from "react";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { TextInput } from "@astryxdesign/core/TextInput";

export default function DropdownMenuSelect({
  label,
  value,
  onChange,
  options,
  placeholder = "Select...",
  buttonClassName,
  buttonVariant = "secondary",
  buttonSize = "md",
  width = "100%",
  menuWidth,
  isDisabled = false,
  searchable = false,
  searchPlaceholder = "Search...",
}) {
  const [query, setQuery] = useState("");
  const selectedValue = value == null ? "" : String(value);
  const selectedOption = options.find((option) => String(option.value) === selectedValue);
  const visibleOptions = searchable && query.trim()
    ? options.filter((option) => String(option.label).toLowerCase().includes(query.trim().toLowerCase()))
    : options;
  const menuOptions = visibleOptions.length > 0
    ? visibleOptions
    : [{ value: "__no-options__", label: "No matching options", isDisabled: true }];
  const items = menuOptions.map((option) => ({
    id: String(option.value),
    label: option.label,
    isDisabled: option.isDisabled,
    onClick: () => onChange(String(option.value)),
  }));

  return (
    <DropdownMenu
      button={{
        label: selectedOption?.label ?? placeholder,
        variant: buttonVariant,
        size: buttonSize,
        width,
        isDisabled,
        className: buttonClassName,
      }}
      items={items}
      menuWidth={menuWidth}
      header={searchable ? (
        <TextInput
          type="search"
          label={`Search ${label.toLowerCase()}`}
          isLabelHidden
          placeholder={searchPlaceholder}
          value={query}
          onChange={setQuery}
          width="100%"
        />
      ) : undefined}
      onOpenChange={(isOpen) => {
        if (!isOpen) setQuery("");
      }}
    />
  );
}
