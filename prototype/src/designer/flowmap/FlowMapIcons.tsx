import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 18, children, ...rest }: IconProps & { children: ReactNode }) {
	return (
		<svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden {...rest}>
			{children}
		</svg>
	);
}

export function IconShare(props: IconProps) {
	return (
		<Base {...props}>
			<path
				d="M16 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm8 6.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
				stroke="currentColor"
				strokeWidth="1.75"
			/>
			<path d="M10.2 13.2l3.6-2.1M10.2 10.8l3.6 2.1" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
		</Base>
	);
}

export function IconPlay(props: IconProps) {
	return (
		<Base {...props}>
			<path d="M8 6.5v11l9-5.5-9-5.5Z" fill="currentColor" />
		</Base>
	);
}

export function IconPhone(props: IconProps) {
	return (
		<Base {...props}>
			<rect x="7" y="2.5" width="10" height="19" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
			<path d="M11 18.5h2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
		</Base>
	);
}

export function IconTablet(props: IconProps) {
	return (
		<Base {...props}>
			<rect x="4.5" y="2.5" width="15" height="19" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
			<path d="M11 18.5h2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
		</Base>
	);
}

export function IconDesktop(props: IconProps) {
	return (
		<Base {...props}>
			<rect x="2.5" y="4" width="19" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
			<path d="M9 20.5h6M12 16.5v4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
		</Base>
	);
}

export function IconUndo(props: IconProps) {
	return (
		<Base {...props}>
			<path d="M9 7L4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
		</Base>
	);
}

export function IconRedo(props: IconProps) {
	return (
		<Base {...props}>
			<path d="M15 7l4.5 4.5L15 16M19 11.5h-9a5 5 0 0 0 0 10h2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
		</Base>
	);
}

export function IconPencil(props: IconProps) {
	return (
		<Base {...props}>
			<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5 4 20Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
		</Base>
	);
}

export function IconBlocks(props: IconProps) {
	return (
		<Base {...props}>
			<path d="M4 4h7v7H4zM13 13h7v7h-7zM4 13h7v7H4zM16.5 4v7M13 7.5h7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
		</Base>
	);
}

export function IconSettings(props: IconProps) {
	return (
		<Base {...props}>
			<path d="M4 7h9M19 7h1M4 17h1M11 17h9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
			<circle cx="16" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.75" />
			<circle cx="8" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.75" />
		</Base>
	);
}
