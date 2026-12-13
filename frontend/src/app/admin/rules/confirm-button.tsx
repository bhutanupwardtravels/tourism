"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

interface ConfirmButtonProps {
    label: string;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
    disabled?: boolean;
    destructive?: boolean;
}

/** A button that asks "are you sure?" before doing something that changes what is live or loses work. */
export function ConfirmButton({ label, title, description, confirmLabel, onConfirm, disabled, destructive }: ConfirmButtonProps) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => setOpen(true)}
                className={cn(
                    "rounded-none border-black/10 text-black hover:bg-black/5",
                    destructive && "text-red-600 hover:bg-red-50 hover:text-red-700",
                )}
            >
                {label}
            </Button>
            <AlertDialog open={open} onOpenChange={setOpen}>
                <AlertDialogContent className="rounded-none bg-white text-black">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-black">{title}</AlertDialogTitle>
                        <AlertDialogDescription>{description}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-none text-black">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className={cn("rounded-none", destructive ? "bg-red-600 hover:bg-red-700" : "bg-amber-600 hover:bg-amber-700")}
                            onClick={() => {
                                setOpen(false);
                                onConfirm();
                            }}
                        >
                            {confirmLabel}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
