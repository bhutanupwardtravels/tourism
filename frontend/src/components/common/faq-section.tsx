"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { JsonLd } from "@/components/common/json-ld";
import { faqPageJsonLd } from "@/lib/structured-data";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/ui/reveal";

interface FaqSectionItem {
    question: string;
    answer: string;
}

interface FaqSectionProps {
    label: string;
    title: string;
    bgText: string;
    items: FaqSectionItem[];
    className?: string;
    /**
     * Emit FAQPage structured data. Only the page that owns these questions
     * should (the travel guide for the site FAQ, each guide for its own
     * questions); pages that repeat site FAQ items pass false so search
     * engines don't see the same FAQ on every page.
     */
    structuredData?: boolean;
}

export function FaqSection({ label, title, bgText, items, className, structuredData = true }: FaqSectionProps) {
    const [openIndex, setOpenIndex] = useState<number | null>(null);

    if (items.length === 0) return null;

    const words = title.split(" ");
    const lastWord = words.pop();
    const leadWords = words.join(" ");

    return (
        <section id="faq" className={cn("py-24 md:py-40 bg-white relative overflow-hidden scroll-mt-24", className)}>
            {structuredData && <JsonLd data={faqPageJsonLd(items)} />}

            {/* Decorative Background Text - Seamless Loop */}
            <div aria-hidden className="absolute top-0 left-0 w-full overflow-hidden opacity-[0.03] select-none pointer-events-none">
                <motion.div
                    animate={{ x: ["0%", "-50%"] }}
                    transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                    className="flex whitespace-nowrap"
                >
                    <span data-word={bgText} className="text-[25vw] font-bold uppercase leading-none tracking-tighter block pr-20 text-black before:content-[attr(data-word)]" />
                    <span data-word={bgText} className="text-[25vw] font-bold uppercase leading-none tracking-tighter block pr-20 text-black before:content-[attr(data-word)]" />
                </motion.div>
            </div>

            <div className="container mx-auto px-6 relative z-10">
                <div className="mb-24 max-w-4xl">
                    <Reveal as="span" y={0} x={-20}
                        className="font-mono text-amber-600 text-xs uppercase tracking-[0.4em] mb-4 block">
                        {label}
                    </Reveal>
                    <Reveal as="h2" y={20} delay={0.1}
                        className="text-5xl md:text-7xl font-light tracking-tighter leading-tight uppercase text-black">
                        {leadWords ? `${leadWords} ` : ""}
                        <span className="italic font-serif normal-case text-amber-600">{lastWord}</span>
                    </Reveal>
                </div>

                <div className="divide-y divide-black/10 border-t border-b border-black/10">
                    {items.map((item, index) => {
                        const isOpen = openIndex === index;
                        return (
                            <Reveal y={20} duration={0.3}
                                key={item.question}
                                className="py-6">
                                <button
                                    type="button"
                                    onClick={() => setOpenIndex(isOpen ? null : index)}
                                    aria-expanded={isOpen}
                                    className="flex w-full items-center justify-between gap-6 text-left text-lg md:text-xl font-medium text-black transition-colors hover:text-amber-600"
                                >
                                    <span>{item.question}</span>
                                    <motion.span
                                        animate={{ rotate: isOpen ? 45 : 0 }}
                                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                                        className="shrink-0 text-2xl leading-none font-light"
                                    >
                                        +
                                    </motion.span>
                                </button>
                                <AnimatePresence initial={false}>
                                    {isOpen && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                                            className="overflow-hidden"
                                        >
                                            <p className="mt-6 text-gray-500 font-light leading-relaxed line-clamp-2 italic text-base">
                                                {item.answer}
                                            </p>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </Reveal>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
