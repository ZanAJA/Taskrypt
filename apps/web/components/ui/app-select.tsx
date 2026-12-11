"use client";

import { Children, isValidElement, useEffect, useRef, useState, type ReactNode, type OptionHTMLAttributes } from "react";
import { Select } from "radix-ui";

type AppSelectProps = {
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value:string)=>void;
  name?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-label"?: string;
};

/** Shared, opaque selection menu with keyboard navigation and native form values. */
export function AppSelect({children,value,defaultValue,onValueChange,name,id,className,disabled,required,"aria-label":label}:AppSelectProps) {
  const options=Children.toArray(children).filter(isValidElement<OptionHTMLAttributes<HTMLOptionElement>>).map(option=>({
    value:String(option.props.value ?? option.props.children),
    label:option.props.children,
    disabled:option.props.disabled,
  }));
  const initial=defaultValue ?? options[0]?.value ?? "";
  const [selection,setSelection]=useState(initial);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const form=trigger.current?.closest("form");
    const reset=()=>setSelection(initial);
    form?.addEventListener("reset",reset);
    return ()=>form?.removeEventListener("reset",reset);
  },[initial]);
  return <Select.Root name={name} value={value ?? selection} onValueChange={next=>{setSelection(next);onValueChange?.(next);}} disabled={disabled} required={required}>
    <Select.Trigger ref={trigger} id={id} aria-label={label} className={`app-select-trigger ${className ?? ""}`}>
      <Select.Value />
      <Select.Icon className="app-select-chevron" aria-hidden="true"><span /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="app-select-menu" position="popper" sideOffset={6} collisionPadding={12}>
        <Select.ScrollUpButton className="app-select-scroll">Scroll up</Select.ScrollUpButton>
        <Select.Viewport className="app-select-viewport">
          {options.map(option=><Select.Item key={option.value} value={option.value} disabled={option.disabled} className="app-select-option">
            <Select.ItemText>{option.label}</Select.ItemText>
          </Select.Item>)}
        </Select.Viewport>
        <Select.ScrollDownButton className="app-select-scroll">Scroll down</Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
}
