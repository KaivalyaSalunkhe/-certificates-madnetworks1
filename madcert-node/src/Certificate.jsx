import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from './api';

export default function Certificate({ site }) {
  const { id } = useParams();
  const [state, setState] = useState({});
  const [copied, setCopied] = useState(false);
  const c = state.cert;
  const url = c ? `${site.base_url}/${c.id}` : '';

  useEffect(() => {
    let live = true;
    setState({}); setCopied(false);
    api('cert', { params: { id } })
      .then(d => live && setState({ cert: d.cert }))
      .catch(e => live && setState({ error: e.message }));
    return () => { live = false; };
  }, [id]);
  useEffect(() => { if (c) document.title = `${c.name} - ${c.course} | ${site.company}`; }, [c, site]);

  if (state.error) return <main className="narrow"><h1>{state.error}</h1><p>Please check the link.</p></main>;
  if (!c) return <main className="narrow">Loading…</main>;

  const [heading] = site.types[c.type];
  const date = new Date(c.issue_date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const img = `/img/${c.id}.png`;
  const linkedinProfile = 'https://www.linkedin.com/profile/add?' + new URLSearchParams({
    startTask: 'CERTIFICATION_NAME', name: c.course, organizationName: site.company,
    issueYear: c.issue_date.slice(0, 4), issueMonth: Number(c.issue_date.slice(5, 7)), certUrl: url, certId: c.id
  });
  const linkedinPost = 'https://www.linkedin.com/sharing/share-offsite/?' + new URLSearchParams({ url });
  const copy = () => navigator.clipboard
    ? navigator.clipboard.writeText(url).then(() => setCopied(true))
    : window.prompt('Copy this link', url);

  return (
    <main className="cpage">
      <div className="chead">
        <p className="eyebrow">{heading}</p>
        <h1>{c.course}</h1>
        <p className="by">Issued by <b>{site.company}</b></p>
      </div>
      <div className="clayout">
        <div className="cimg"><img src={img} alt={`${heading} for ${c.name}`} /></div>
        <aside className="cside">
          <h2>Certificate details</h2>
          <dl>
            <dt>Recipient</dt><dd>{c.name}</dd>
            <dt>Course</dt><dd>{c.course}</dd>
            <dt>Issued on</dt><dd>{date}</dd>
            {c.hours && <><dt>Duration</dt><dd>{c.hours}</dd></>}
            <dt>Certificate no.</dt><dd>{c.id}</dd>
          </dl>
          <a className="btn" href={linkedinProfile} target="_blank" rel="noopener noreferrer">Add to LinkedIn profile</a>
          <a className="btn alt" href={linkedinPost} target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
          <button className="alt" onClick={copy}>{copied ? 'Link copied' : 'Copy certificate link'}</button>
          <a className="btn alt" href={import.meta.env.VITE_DEMO ? img : img + '?download=1'} download={`certificate-${c.id}.png`}>Download image</a>
          <button className="alt" onClick={() => window.print()}>Download PDF</button>
        </aside>
      </div>
    </main>
  );
}
