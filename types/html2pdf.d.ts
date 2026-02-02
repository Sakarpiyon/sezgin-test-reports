declare module "html2pdf.js" {
    const html2pdf: () => {
        from: (element: HTMLElement) => any;
        set: (options: Record<string, unknown>) => any;
        save: () => Promise<void> | void;
    };
    export default html2pdf;
}
