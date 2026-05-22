interface SimLayoutProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

export default function SimLayout({ title, description, children }: SimLayoutProps) {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        {description && (
          <p className="mt-1 text-slate-400 text-sm">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}
