"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { focusListOnTouch } from "./picker-focus";
import { COUNTRIES, countryFlagEmoji } from "@/lib/countries";

interface CountrySelectProps {
    value: string; // ISO2 country code, e.g. "BT"
    onChange: (iso2: string) => void;
    /** Extra classes for the dropdown panel — needed when the trigger sits inside
     *  an overlay stacked above the popover's default z-50. */
    contentClassName?: string;
    placeholder?: string;
    /** id of the visible <label> naming this control. */
    ariaLabelledBy?: string;
}

export function CountrySelect({
    value,
    onChange,
    placeholder = "Select country",
    contentClassName,
    ariaLabelledBy,
}: CountrySelectProps) {
    const [open, setOpen] = useState(false);
    const selected = COUNTRIES.find((country) => country.iso2 === value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-labelledby={ariaLabelledBy}
                    className="flex w-full items-center justify-between py-4 text-lg font-light text-black focus:outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                >
                    <span className={cn("min-w-0 truncate", !selected && "text-gray-500")}>
                        {selected ? `${countryFlagEmoji(selected.iso2)} ${selected.name}` : placeholder}
                    </span>
                    <ChevronDown className="w-4 h-4 shrink-0 text-gray-400" />
                </button>
            </PopoverTrigger>
            <PopoverContent align="start" className={cn("w-72 rounded-none p-0", contentClassName)}
                onOpenAutoFocus={focusListOnTouch}
            >
                <Command
                    filter={(itemValue, search) =>
                        itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
                    }
                    className="rounded-none"
                >
                    <CommandInput placeholder="Search country..." />
                    <CommandList className="max-h-72">
                        <CommandEmpty>No country found.</CommandEmpty>
                        <CommandGroup>
                            {COUNTRIES.map((country) => (
                                <CommandItem
                                    key={country.iso2}
                                    value={country.name}
                                    onSelect={() => {
                                        onChange(country.iso2);
                                        setOpen(false);
                                    }}
                                    className="rounded-none"
                                >
                                    <Check
                                        className={cn(
                                            "size-4",
                                            country.iso2 === value ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                    {countryFlagEmoji(country.iso2)} {country.name}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
