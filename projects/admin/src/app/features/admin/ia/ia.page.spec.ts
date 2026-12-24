import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IaPage } from './ia.page';

describe('IaPage', () => {
  let fixture: ComponentFixture<IaPage>;
  let page: IaPage;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IaPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimationsAsync(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IaPage);
    page = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [],
    });
    flushBesoins();
    http.expectOne('http://localhost:8080/api/int/auth/me').flush({ displayName: 'Admin' });
    http.expectOne('http://localhost:8080/api/int/auth/spaces').flush({ roles: [], teacherRequest: 'none' });
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('montre une liste vide sans connexion d’exemple', () => {
    expect(fixture.nativeElement.textContent).toContain('Aucune connexion.');
    expect(fixture.nativeElement.textContent).toContain('Aucun besoin.');
    expect(fixture.nativeElement.textContent).not.toContain('openai');
    expect(fixture.nativeElement.querySelector('[data-testid="ia-key"]')).not.toBeNull();
  });

  it('affiche le besoin, la consommation et l’historique renvoyés', () => {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [
        { id: 9, provider: 'openai', model: 'depart', testSucceeded: true, defaultMarked: false },
        { id: 7, provider: 'openai', model: 'gpt-4o', testSucceeded: true, defaultMarked: false },
      ],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [
        {
          code: 'openai',
          name: 'OpenAI',
          models: [{ id: 'openai/gpt-4o', name: 'GPT-4o', catalogs: ['openrouter'] }],
        },
      ],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        { code: 'question-draft', label: 'Proposer des questions', provider: 'openai', model: 'depart', active: true },
      ],
      providers: ['openai'],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/usage')).flush({
      from: '2026-11-23',
      to: '2026-11-23',
      lines: [
        {
          date: '2026-11-23',
          code: 'question-draft',
          label: 'Proposer des questions',
          provider: 'openai',
          model: 'depart',
          calls: 1,
          tokens: 20,
        },
      ],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [
        {
          code: 'question-draft',
          label: 'Proposer des questions',
          adminName: 'Ada',
          dateLabel: '24 novembre 2026',
          timeLabel: '00:30',
          oldProvider: 'openai',
          oldModel: 'depart',
          newProvider: 'openai',
          newModel: 'mini',
        },
      ],
    });
    fixture.detectChanges();

    const route = fixture.nativeElement.querySelector('[data-testid="ia-route-question-draft"]') as HTMLElement;
    expect(route.textContent).toContain('Proposer des questions');
    expect(route.textContent).toContain('Actif');
    expect(fixture.nativeElement.textContent).toContain('2026-11-23');
    expect(fixture.nativeElement.textContent).toContain('1 appels');
    expect(fixture.nativeElement.textContent).toContain('20 tokens');
    expect(fixture.nativeElement.textContent).toContain('Ada');
    expect(fixture.nativeElement.textContent).toContain('24 novembre 2026');
    expect(fixture.nativeElement.textContent).toContain('00:30');

    const select = route.querySelector('[data-testid="ia-route-connection"]') as HTMLSelectElement;
    expect(select.textContent).toContain('gpt-4o');
    expect(select.textContent).toContain('openai');
    expect(select.textContent).not.toContain('depart');
    select.value = '7';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(select.value).toBe('7');
    (route.querySelector('[data-testid="ia-route-change"]') as HTMLButtonElement).click();

    const changed = http.expectOne(
      (req) => req.method === 'PUT' && req.url.endsWith('/admin/ai/routes/question-draft'),
    );
    expect(changed.request.body).toEqual({ provider: 'openai', model: 'gpt-4o', modelId: '' });
    changed.flush({
      code: 'question-draft',
      label: 'Proposer des questions',
      provider: 'openai',
      model: 'gpt-4o',
      active: true,
      warning: null,
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'question-draft',
          label: 'Proposer des questions',
          provider: 'openai',
          model: 'gpt-4o',
          active: true,
        },
      ],
      providers: ['openai'],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
    fixture.detectChanges();
  });

  it('choisit un modèle Control Center sans retirer le réglage déjà gardé', () => {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [{ id: 7, provider: 'openai', model: 'gpt-4o', testSucceeded: true, defaultMarked: false }],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'question-draft',
          label: 'Proposer des questions',
          provider: 'openai',
          model: 'depart',
          active: true,
          consigne: 'Aide.',
        },
      ],
      providers: ['openai'],
      models: [{ id: 'm1', provider: 'deepseek', model: 'deepseek-flash', label: 'DeepSeek Flash' }],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/usage')).flush({
      from: '2026-11-23',
      to: '2026-11-23',
      lines: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
    fixture.detectChanges();

    const route = fixture.nativeElement.querySelector('[data-testid="ia-route-question-draft"]') as HTMLElement;
    expect(route.textContent).toContain('Réglage conservé');
    expect(route.textContent).toContain('depart');
    expect((route.querySelector('[data-testid="ia-route-consigne"]') as HTMLTextAreaElement).value).toBe('Aide.');
    const select = route.querySelector('[data-testid="ia-route-connection"]') as HTMLSelectElement;
    expect(select.textContent).toContain('DeepSeek Flash');
    select.value = 'm1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    (route.querySelector('[data-testid="ia-route-change"]') as HTMLButtonElement).click();
    const changed = http.expectOne(
      (req) => req.method === 'PUT' && req.url.endsWith('/admin/ai/routes/question-draft'),
    );
    expect(changed.request.body).toEqual({ provider: 'deepseek', model: 'deepseek-flash', modelId: 'm1' });
    changed.flush({
      code: 'question-draft',
      label: 'Proposer des questions',
      provider: 'deepseek',
      model: 'deepseek-flash',
      active: true,
      consigne: 'Aide.',
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'question-draft',
          label: 'Proposer des questions',
          provider: 'deepseek',
          model: 'deepseek-flash',
          active: true,
          consigne: 'Aide.',
          linkedModelId: 'm1',
          linkedProvider: 'deepseek',
          linkedModel: 'deepseek-flash',
        },
      ],
      providers: ['openai'],
      models: [{ id: 'm1', provider: 'deepseek', model: 'deepseek-flash', label: 'DeepSeek Flash' }],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('deepseek-flash');
  });

  it('affiche la consigne renvoyée et enregistre le texte saisi', () => {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'project-dialogue',
          label: 'Guider un projet',
          provider: 'openai',
          model: 'depart',
          active: true,
          consigne: 'Aide l’enfant.',
        },
      ],
      providers: ['openai'],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/usage')).flush({
      from: '2026-11-23',
      to: '2026-11-23',
      lines: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
    fixture.detectChanges();

    const route = fixture.nativeElement.querySelector('[data-testid="ia-route-project-dialogue"]') as HTMLElement;
    const field = route.querySelector('[data-testid="ia-route-consigne"]') as HTMLTextAreaElement;
    expect(field.value).toBe('Aide l’enfant.');
    field.value = 'Nouveau guide.';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (route.querySelector('[data-testid="ia-route-consigne-save"]') as HTMLButtonElement).click();

    const saved = http.expectOne(
      (req) => req.method === 'PUT' && req.url.endsWith('/admin/ai/routes/project-dialogue/consigne'),
    );
    expect(saved.request.body).toEqual({ consigne: 'Nouveau guide.' });
    saved.flush({
      code: 'project-dialogue',
      label: 'Guider un projet',
      provider: 'openai',
      model: 'depart',
      active: true,
      consigne: 'Nouveau guide.',
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'project-dialogue',
          label: 'Guider un projet',
          provider: 'openai',
          model: 'depart',
          active: true,
          consigne: 'Nouveau guide.',
        },
      ],
      providers: ['openai'],
    });
    fixture.detectChanges();

    const reread = fixture.nativeElement.querySelector(
      '[data-testid="ia-route-consigne"]',
    ) as HTMLTextAreaElement;
    expect(reread.value).toBe('Nouveau guide.');
  });

  it('affiche le refus de l’API et retrouve la consigne déjà gardée', () => {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'project-dialogue',
          label: 'Guider un projet',
          provider: 'openai',
          model: 'depart',
          active: true,
          consigne: '',
        },
      ],
      providers: ['openai'],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/usage')).flush({
      from: '2026-11-23',
      to: '2026-11-23',
      lines: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
    fixture.detectChanges();

    const route = fixture.nativeElement.querySelector('[data-testid="ia-route-project-dialogue"]') as HTMLElement;
    const field = route.querySelector('[data-testid="ia-route-consigne"]') as HTMLTextAreaElement;
    expect(field.value).toBe('');
    field.value = 'Trop long';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (route.querySelector('[data-testid="ia-route-consigne-save"]') as HTMLButtonElement).click();
    http
      .expectOne((req) => req.method === 'PUT' && req.url.endsWith('/admin/ai/routes/project-dialogue/consigne'))
      .flush({ message: 'Consigne refusée.' }, { status: 400, statusText: 'Bad Request' });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'project-dialogue',
          label: 'Guider un projet',
          provider: 'openai',
          model: 'depart',
          active: true,
          consigne: '',
        },
      ],
      providers: ['openai'],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Consigne refusée.');
    const kept = fixture.nativeElement.querySelector('[data-testid="ia-route-consigne"]') as HTMLTextAreaElement;
    expect(kept.value).toBe('');
  });

  it('propose les fournisseurs et les modèles renvoyés par les catalogues', () => {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [
        { code: 'openrouter', name: 'OpenRouter', available: true, message: '1 modèles' },
        { code: 'modelsdev', name: 'models.dev', available: true, message: '1 modèles' },
        {
          code: 'artificial-analysis',
          name: 'Artificial Analysis',
          available: false,
          message: 'Clé Artificial Analysis absente.',
        },
      ],
      providers: [
        { code: 'deepseek', name: 'DeepSeek', models: [{ id: 'deepseek-flash', name: 'DeepSeek Flash', catalogs: ['openrouter'] }] },
        { code: 'qwen', name: 'Qwen', models: [{ id: 'qwen4-max', name: 'Qwen4 Max', catalogs: ['modelsdev'] }] },
      ],
    });
    flushBesoins();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('OpenRouter');
    expect(text).toContain('Clé Artificial Analysis absente.');
    const provider = fixture.nativeElement.querySelector('[data-testid="ia-provider"]') as HTMLInputElement;
    provider.value = 'qw';
    provider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const providerList = fixture.nativeElement.querySelector('[data-testid="ia-provider-suggestions"]') as HTMLElement;
    expect(providerList.textContent).toContain('Qwen');
    expect(providerList.textContent).not.toContain('DeepSeek');
    (providerList.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const opened = fixture.nativeElement.querySelector('[data-testid="ia-model-suggestions"]') as HTMLElement;
    expect(opened.textContent).toContain('Qwen4 Max');

    const model = fixture.nativeElement.querySelector('[data-testid="ia-model"]') as HTMLInputElement;
    model.value = 'max';
    model.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const modelList = fixture.nativeElement.querySelector('[data-testid="ia-model-suggestions"]') as HTMLElement;
    expect(modelList.textContent).toContain('Qwen4 Max');
    expect(modelList.textContent).not.toContain('DeepSeek Flash');
  });

  it('affiche le modèle et le fournisseur renvoyés, sans clé', () => {
    reload([{ id: 4, provider: 'openai', model: 'mini' }]);

    const row = fixture.nativeElement.querySelector('[data-testid="ia-connection-4"]') as HTMLElement;
    expect(row.textContent).toContain('mini');
    expect(row.textContent).toContain('openai');
    expect(row.textContent).not.toContain('secrete');
  });

  it('envoie la clé puis la retire du formulaire', () => {
    page.provider.set('openai');
    page.model.set('mini');
    page.apiKey.set('secrete');
    page.create();

    const created = http.expectOne((req) => req.method === 'POST' && req.url.endsWith('/admin/ai/connections'));
    expect(created.request.body).toEqual({ provider: 'openai', model: 'mini', apiKey: 'secrete' });
    created.flush({ id: 4, provider: 'openai', model: 'mini' });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [{ id: 4, provider: 'openai', model: 'mini' }],
    });
    fixture.detectChanges();

    expect(page.apiKey()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('mini');
    expect(fixture.nativeElement.textContent).not.toContain('secrete');
  });

  it('affiche le message de l’API et n’ajoute pas la connexion refusée', () => {
    page.provider.set('autre');
    page.model.set('mini');
    page.apiKey.set('cle');
    page.create();
    http
      .expectOne((req) => req.method === 'POST' && req.url.endsWith('/admin/ai/connections'))
      .flush({ message: 'Ce modèle est déjà connecté.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ce modèle est déjà connecté.');
    expect(page.connections()).toEqual([]);
  });

  it('montre le résultat de l’essai renvoyé', () => {
    reload([{ id: 4, provider: 'openai', model: 'mini' }]);

    (fixture.nativeElement.querySelector('[data-testid="ia-test"]') as HTMLButtonElement).click();
    http
      .expectOne((req) => req.method === 'POST' && req.url.endsWith('/admin/ai/connections/4/test'))
      .flush({ success: false, message: 'panne' });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [{ id: 4, provider: 'openai', model: 'mini', testSucceeded: false, defaultMarked: false }],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [],
      providers: [],
    });
    fixture.detectChanges();

    const trial = fixture.nativeElement.querySelector('[data-testid="ia-trial"]') as HTMLElement;
    expect(trial.textContent).toContain('panne');
  });

  it('affiche l’avertissement renvoyé sur le besoin', () => {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [
        {
          code: 'question-draft',
          label: 'Proposer des questions',
          provider: 'openai',
          model: 'depart',
          active: true,
          warning: 'Ce besoin n’a plus de connexion utilisable. Il était lié à openai depart.',
        },
      ],
      providers: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/usage')).flush({
      from: '2026-11-23',
      to: '2026-11-23',
      lines: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
    fixture.detectChanges();

    const warning = fixture.nativeElement.querySelector('[data-testid="ia-route-warning"]') as HTMLElement;
    expect(warning.textContent).toContain('openai depart');
  });

  it('envoie une nouvelle clé vide du formulaire et ne la réaffiche pas', () => {
    reload([{ id: 4, provider: 'openai', model: 'mini', testSucceeded: true, defaultMarked: true }]);
    const row = fixture.nativeElement.querySelector('[data-testid="ia-connection-4"]') as HTMLElement;
    const field = row.querySelector('[data-testid="ia-key-edit"]') as HTMLInputElement;
    expect(field.value).toBe('');
    field.value = 'nouvelle';
    (row.querySelector('[data-testid="ia-key-save"]') as HTMLButtonElement).click();

    const saved = http.expectOne(
      (req) => req.method === 'PUT' && req.url.endsWith('/admin/ai/connections/4'),
    );
    expect(saved.request.body).toEqual({ apiKey: 'nouvelle' });
    saved.flush({ id: 4, provider: 'openai', model: 'mini', testSucceeded: false, defaultMarked: false });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [{ id: 4, provider: 'openai', model: 'mini', testSucceeded: false, defaultMarked: false }],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [],
      providers: [],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('nouvelle');
    expect((fixture.nativeElement.querySelector('[data-testid="ia-key-edit"]') as HTMLInputElement).value).toBe('');
  });

  it('supprime la connexion demandée', () => {
    reload([{ id: 4, provider: 'openai', model: 'mini' }]);
    const row = fixture.nativeElement.querySelector('[data-testid="ia-connection-4"]') as HTMLElement;
    (row.querySelector('[data-testid="ia-delete"]') as HTMLButtonElement).click();

    const removed = http.expectOne(
      (req) => req.method === 'DELETE' && req.url.endsWith('/admin/ai/connections/4'),
    );
    removed.flush(null);
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [],
      providers: [],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Aucune connexion.');
  });

  it('propose de déplacer la marque seulement sur un essai réussi', () => {
    reload([
      { id: 4, provider: 'openai', model: 'mini', testSucceeded: true, defaultMarked: true },
      { id: 5, provider: 'openai', model: 'grand', testSucceeded: true, defaultMarked: false },
    ]);

    const marked = fixture.nativeElement.querySelector('[data-testid="ia-connection-4"]') as HTMLElement;
    const other = fixture.nativeElement.querySelector('[data-testid="ia-connection-5"]') as HTMLElement;
    expect(marked.textContent).toContain('par défaut');
    expect(marked.querySelector('[data-testid="ia-default-mark"]')).toBeNull();
    (other.querySelector('[data-testid="ia-default-mark"]') as HTMLButtonElement).click();

    const request = http.expectOne(
      (req) => req.method === 'PUT' && req.url.endsWith('/admin/ai/connections/5/default'),
    );
    request.flush({ id: 5, provider: 'openai', model: 'grand', testSucceeded: true, defaultMarked: true });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections: [
        { id: 4, provider: 'openai', model: 'mini', testSucceeded: true, defaultMarked: false },
        { id: 5, provider: 'openai', model: 'grand', testSucceeded: true, defaultMarked: true },
      ],
    });
    fixture.detectChanges();

    expect(
      (fixture.nativeElement.querySelector('[data-testid="ia-connection-5"]') as HTMLElement).textContent,
    ).toContain('par défaut');
  });

  function reload(
    connections: {
      id: number;
      provider: string;
      model: string;
      testSucceeded?: boolean;
      defaultMarked?: boolean;
    }[],
  ): void {
    page.ngOnInit();
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/connections')).flush({
      connections,
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/catalog')).flush({
      catalogs: [],
      providers: [],
    });
    flushBesoins();
    fixture.detectChanges();
  }

  function flushBesoins(): void {
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/routes')).flush({
      routes: [],
      providers: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/usage')).flush({
      from: '2026-11-23',
      to: '2026-11-23',
      lines: [],
    });
    http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/admin/ai/route-changes')).flush({
      changes: [],
    });
  }
});
