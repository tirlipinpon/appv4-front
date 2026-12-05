import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { AvatarRenderer } from '@appv4/ui';

import type {
  ParentChildResponse,
  ParentSchoolOption,
  SchoolNormalizedAddress,
  SchoolOption,
} from '../../core/api/api-models';
import { UnsavedChangesRegistry } from '../../core/unsaved-changes/unsaved-changes.registry';
import { IMAGE_REQUIRED, PIN_FORMAT, PIN_MISMATCH } from './child-entry';
import { ParentChildrenPage } from './parent-children.page';

const childrenUrl = 'http://localhost:8080/api/int/parent/children';
const spacesUrl = 'http://localhost:8080/api/int/auth/spaces';
const accountUrl = 'http://localhost:8080/api/int/auth/me';

const invitationsUrl = 'http://localhost:8080/api/int/parent/children/invitations';
const demandesUrl = 'http://localhost:8080/api/int/parent/children/demandes';
const transfersUrl = 'http://localhost:8080/api/int/parent/children/transferts';
const schoolCountriesUrl = 'http://localhost:8080/api/int/schools/countries';

function expectTransfers(http: HttpTestingController): void {
  http.expectOne(transfersUrl).flush([]);
}

function expectHolders(http: HttpTestingController, ids: number[]): void {
  for (const id of ids) {
    http.expectOne(`${childrenUrl}/${id}/holders`).flush([]);
  }
}

function child(partial: ParentChildResponse): ParentChildResponse {
  return { referent: true, pendingInvitationCount: 0, ...partial };
}

const lea = child({
  id: 1,
  firstName: 'Léa',
  lastName: 'Martin',
  sex: 'FILLE',
  links: [{ otherChildId: 2, label: 'Frère' }],
});
const noah = child({
  id: 2,
  firstName: 'Noah',
  lastName: 'Martin',
  sex: 'GARCON',
  links: [{ otherChildId: 1, label: 'Sœur' }],
});
const camille = child({
  id: 3,
  firstName: 'Camille',
  lastName: 'Martin',
  sex: 'NON_GENRE',
  links: [],
});

describe('ParentChildrenPage liens', () => {
  let fixture: ComponentFixture<ParentChildrenPage>;
  let page: ParentChildrenPage;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentChildrenPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimationsAsync(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentChildrenPage);
    page = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(childrenUrl).flush({ children: [lea, noah, camille], schools: [], curricula: [] });
    expectHolders(http, [1, 2, 3]);
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
    http.expectOne(schoolCountriesUrl).flush({ countries: ['Belgique', 'France'] });
    http.expectOne(spacesUrl).flush({ roles: ['parent'], teacherRequest: 'none' });
    http.expectOne(accountUrl).flush({ displayName: 'Tony' });
    fixture.detectChanges();
    TestBed.inject(UnsavedChangesRegistry).markClean();
  });

  afterEach(() => {
    http.verify();
  });

  it('dessine le personnage renvoyé pour la fiche', async () => {
    page.children.set([{
      ...lea,
      character: { styleCode: 'lorelei', options: { backgroundColor: ['ffffff'] }, pins: [] },
    }, noah]);
    fixture.detectChanges();
    await TestBed.inject(AvatarRenderer).load('lorelei');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[data-testid="child-1"] [data-testid="child-character"]')?.getAttribute('src'))
      .toContain('svg');
    expect(root.querySelector('[data-testid="child-2"] [data-testid="child-character"]')).toBeNull();
  });

  it('propose les mots du garçon choisi, et vide Sœur quand on passe de Léa à Noah', () => {
    page.openForm();
    page.onLinkTarget(1);
    page.link.set('SOEUR');

    page.onLinkTarget(2);
    fixture.detectChanges();

    expect(page.relationChoices().map((item) => item.label)).toEqual([
      'Frère',
      'Demi-frère',
      'Jumeau',
      'Cousin',
    ]);
    expect(page.link()).toBe('');

    page.sex.set('GARCON');
    page.save();
    expect(page.error()).toBe('Choisis le lien avec Noah.');
    http.expectNone(childrenUrl);
  });

  it('coche le mot déjà enregistré, selon le sexe de l’autre enfant', () => {
    page.edit(lea);
    page.onLinkTarget(2);
    expect(page.link()).toBe('FRERE');

    page.edit(noah);
    page.onLinkTarget(1);
    expect(page.relationChoices().map((item) => item.label)).toEqual([
      'Sœur',
      'Demi-sœur',
      'Jumelle',
      'Cousine',
    ]);
    expect(page.link()).toBe('SOEUR');
  });

  it('affiche la photo déjà enregistrée dans Modifier, sans la renvoyer', async () => {
    const url = 'blob:http://localhost/photo-lea';
    page.photos.set({ 1: url });
    page.edit({ ...lea, hasPhoto: true });
    expect(page.photoPreview()).toBe(url);
    expect(page.photoBase64()).toBeNull();

    await page.onPhoto(fileEvent(await squarePng(40)));
    expect(page.photoPreview()).toBeNull();
    page.cancelCrop();
    expect(page.photoPreview()).toBe(url);
    expect(page.keepPhoto()).toBeTrue();
    expect(page.photoBase64()).toBeNull();
  });

  it('propose les quatre mots neutres pour un enfant non genré', () => {
    page.openForm();
    page.onLinkTarget(3);
    expect(page.relationChoices().map((item) => item.label)).toEqual([
      'Frère/sœur',
      'Demi-frère/sœur',
      'Jumeau/jumelle',
      'Cousin/cousine',
    ]);
  });

  it('ignore les lettres du code et de l’âge, et n’envoie rien si le code ou l’âge est refusé', () => {
    fill(page);
    const pin = inputEvent('48a1');
    page.onPinInput(pin);
    expect(page.pin()).toBe('481');
    expect((pin.target as HTMLInputElement).value).toBe('481');

    const age = inputEvent('7 ans');
    page.onAgeInput(age);
    expect(page.age()).toBe('7');
    expect((age.target as HTMLInputElement).value).toBe('7');
    page.onAgeInput(inputEvent('sept'));
    expect(page.age()).toBe('');

    page.age.set('7');
    page.pin.set('4821');
    page.pinConfirmation.set('4822');
    page.save();
    expect(page.error()).toBe(PIN_MISMATCH);
    http.expectNone(childrenUrl);

    page.pin.set('482');
    page.pinConfirmation.set('482');
    page.save();
    expect(page.error()).toBe(PIN_FORMAT);
    http.expectNone(childrenUrl);

    page.onPinInput(inputEvent('4821'));
    page.onPinConfirmationInput(inputEvent('4821'));
    expect(page.error()).toBeNull();

    page.age.set('1');
    page.save();
    expect(page.error()).toContain('entre 2 et 18');
    http.expectNone(childrenUrl);

    page.age.set('');
    page.avatarCode.set(null);
    page.pin.set('4821');
    page.pinConfirmation.set('4821');
    page.save();
    expect(page.error()).toContain('entre 2 et 18');

    page.age.set('7');
    page.save();
    expect(page.error()).toBe(IMAGE_REQUIRED);
    http.expectNone(childrenUrl);
  });

  it('cherche l’école par nom dans le pays de la fiche, huit au plus, et garde l’id choisi', fakeAsync(() => {
    page.openForm();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[data-testid="school-picker-country"]')).toBeNull();
    expect(nameField(root).disabled).toBeTrue();

    page.onCountry('France');
    fixture.detectChanges();
    expect(nameField(root).disabled).toBeFalse();
    typeName(root, 'L');
    tick(400);
    http.expectNone((request) => request.url.endsWith('/schools'));

    typeName(root, 'lyc');
    tick(300);
    const search = http.expectOne((request) => request.url.endsWith('/schools'));
    expect(search.request.params.get('country')).toBe('France');
    expect(search.request.params.get('query')).toBe('lyc');
    expect(search.request.params.get('limit')).toBe('8');
    search.flush({ schools: [lycee], nextCursor: null });
    fixture.detectChanges();

    const card = root.querySelector('[data-testid="school-picker-result-1"]') as HTMLButtonElement;
    expect(card.textContent).toContain('Lycée Victor Hugo');
    expect(card.textContent).toContain('12 rue des Écoles, 75005 Paris');
    card.click();
    fixture.detectChanges();
    expect(page.schoolId()).toBe(1);
    expect(page.gradeOptions()).toEqual(['6e', '5e']);
    expect(root.querySelector('[data-testid="school-picker-selected"]')?.textContent).toContain('75005 Paris');

    (root.querySelector('[data-testid="school-picker-clear"]') as HTMLButtonElement).click();
    expect(page.schoolId()).toBeNull();

    page.onSchoolPicked(lycee);
    page.grade.set('6e');
    page.onCountry('Belgique');
    expect(page.schoolId()).toBeNull();
    expect(page.grade()).toBeNull();
    expect(page.schoolResults()).toEqual([]);
  }));

  it('ignore une ancienne recherche terminee apres la nouvelle', () => {
    page.onCountry('France');
    page.onSchoolNameSearch('ly');
    const old = http.expectOne((request) => request.url.endsWith('/schools'));
    page.onSchoolNameSearch('lyc');
    const latest = http.expectOne((request) => request.url.endsWith('/schools'));
    latest.flush({ schools: [schools[0]], nextCursor: null });
    old.flush({ schools: [schools[1]], nextCursor: null });
    expect(page.schoolResults().map((school) => school.id)).toEqual([schools[0].id]);
  });

  it('valide l’adresse par l’API, confirme, puis enregistre seulement schoolId', () => {
    fill(page);
    page.pin.set('4821');
    page.pinConfirmation.set('4821');

    page.onSchoolAddressSearch({ lines: ['12 rue des Ecoles', 'Paris'], confirmed: false });
    const first = http.expectOne((request) => request.url.endsWith('/schools/address-matches'));
    expect(first.request.method).toBe('POST');
    expect(first.request.body).toEqual({ country: 'France', addressLines: ['12 rue des Ecoles', 'Paris'], confirmed: false });
    first.flush({ status: 'NEEDS_CONFIRMATION', address: paris, schools: [] });
    expect(page.addressMatch()?.status).toBe('NEEDS_CONFIRMATION');

    page.onSchoolAddressSearch({ lines: ['12 rue des Ecoles', 'Paris'], confirmed: true });
    expect(page.addressMatch()).toBeNull();
    const confirmed = http.expectOne((request) => request.url.endsWith('/schools/address-matches'));
    expect(confirmed.request.body.confirmed).toBeTrue();
    confirmed.flush({ status: 'RESOLVED', address: paris, schools: [lycee] });
    expect(page.addressMatch()?.schools.map((school) => school.id)).toEqual([1]);

    page.onSchoolPicked(lycee);
    page.save();
    const created = http.expectOne(childrenUrl);
    expect(created.request.body.schoolId).toBe(1);
    expect(Object.keys(created.request.body)).not.toContain('schoolName');
    created.flush({ id: 9 });
    http.expectOne(childrenUrl).flush({ children: [], schools: [], curricula: [] });
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
  });

  it('garde la recherche par nom quand la validation d’adresse est indisponible', () => {
    page.onCountry('France');
    page.onSchoolAddressSearch({ lines: ['12 rue des Ecoles'], confirmed: false });
    http.expectOne((request) => request.url.endsWith('/schools/address-matches'))
      .flush({ status: 'UNAVAILABLE', schools: [] });
    expect(page.addressMatch()?.status).toBe('UNAVAILABLE');
    expect(page.error()).toBeNull();

    page.onSchoolNameSearch('lyc');
    http.expectOne((request) => request.url.endsWith('/schools')).flush({ schools: [lycee], nextCursor: null });
    expect(page.schoolResults().map((school) => school.id)).toEqual([1]);
  });

  it('affiche le refus de l’API sur l’adresse', () => {
    page.onCountry('France');
    page.onSchoolAddressSearch({ lines: ['x'], confirmed: false });
    http.expectOne((request) => request.url.endsWith('/schools/address-matches'))
      .flush({ message: 'Adresse trop longue.' }, { status: 400, statusText: 'Bad Request' });
    expect(page.error()).toBe('Adresse trop longue.');
    expect(page.addressMatch()).toBeNull();
  });

  it('reprend l’école déjà enregistrée dans le résumé de Modifier', () => {
    page.schools.set(schools);
    page.edit({ ...lea, country: 'France', schoolId: 1, schoolName: 'Lycée Victor Hugo' });
    fixture.detectChanges();
    const summary = fixture.nativeElement.querySelector('[data-testid="school-picker-selected"]') as HTMLElement;
    expect(summary.textContent).toContain('Lycée Victor Hugo');
    expect(page.schoolId()).toBe(1);
  });

  it('envoie le WebP recadré, et n’ouvre pas le cadre si le fichier est refusé', async () => {
    fill(page);
    const pdf = new File(['bonjour'], 'note.pdf', { type: 'application/pdf' });
    await page.onPhoto(fileEvent(pdf));
    expect(page.error()).toBe("Le fichier n'est pas une image.");
    expect(page.cropOpen()).toBeFalse();

    const heavy = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' });
    await page.onPhoto(fileEvent(heavy));
    expect(page.error()).toBe("L'image dépasse 5 Mo.");
    expect(page.photoBase64()).toBeNull();

    await page.onPhoto(fileEvent(await squarePng(1800)));
    expect(page.cropOpen()).toBeTrue();
    expect(await longestSide(page.cropSourceUrl())).toBe(1600);
    expect(page.photoBase64()).toBeNull();

    page.cancelCrop();
    expect(page.cropOpen()).toBeFalse();
    expect(page.photoPreview()).toBeNull();
    page.pin.set('4821');
    page.pinConfirmation.set('4821');
    page.save();
    expect(page.error()).toBe(IMAGE_REQUIRED);
    http.expectNone(childrenUrl);

    await page.onPhoto(fileEvent(await squarePng(80)));
    expect(await longestSide(page.cropSourceUrl())).toBe(80);
    fixture.detectChanges();
    await waitForCrop(page, fixture);
    expect(page.cropOpen()).toBeFalse();
    expect(page.photoContentType()).toBe('image/webp');
    expect(page.photoPreview()).toContain('image/webp');
    const preview = await loadImage(page.photoPreview() ?? '');
    expect(preview.naturalWidth).toBe(preview.naturalHeight);
    page.chooseAvatar('fox');
    expect(page.photoPreview()).toBeNull();
    expect(page.avatarCode()).toBe('fox');
  });

  it('envoie les centres d\'intérêt dans l\'ordre saisi et ne les montre pas sur la carte', () => {
    page.children.set([{ ...lea, interests: ['Pokémon'] }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="child-interest-chip"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Pokémon');

    fill(page);
    page.interestDraft.set('formule 1');
    page.addInterest(enter());
    page.interestDraft.set('Pokémon');
    page.addInterest(enter());
    page.pin.set('4821');
    page.pinConfirmation.set('4821');
    page.save();

    const created = http.expectOne(childrenUrl);
    expect(created.request.method).toBe('POST');
    expect(created.request.body.interests).toEqual(['formule 1', 'Pokémon']);
    created.flush({ id: 9, firstName: 'Léa', interests: ['formule 1', 'Pokémon'] });
    http.expectOne(childrenUrl).flush({
      children: [{ ...lea, id: 9, interests: ['formule 1', 'Pokémon'] }],
      schools: [],
      curricula: [],
    });
    expectHolders(http, [9]);
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
    page.edit({ ...lea, id: 9, interests: ['formule 1', 'Pokémon'] });
    expect(page.interests()).toEqual(['formule 1', 'Pokémon']);
  });

  it('garde la virgule dans une seule pastille et affiche le refus de l\'API', () => {
    fill(page);
    page.interestDraft.set('foot, basket');
    page.addInterest(enter());
    expect(page.interests()).toEqual(['foot, basket']);
    page.pin.set('4821');
    page.pinConfirmation.set('4821');
    page.save();
    const created = http.expectOne(childrenUrl);
    expect(created.request.body.interests).toEqual(['foot, basket']);
    created.flush(
      { message: "Un centre d'intérêt ne peut contenir que des lettres, des chiffres, des espaces, un tiret ou une apostrophe." },
      { status: 400, statusText: 'Bad Request' },
    );
    expect(page.error()).toBe("Un centre d'intérêt ne peut contenir que des lettres, des chiffres, des espaces, un tiret ou une apostrophe.");
    expect(page.formOpen()).toBeTrue();
    expect(page.interests()).toEqual(['foot, basket']);
  });

  it('refuse la onzième pastille avec la phrase de limite', () => {
    page.interests.set(['mot1', 'mot2', 'mot3', 'mot4', 'mot5', 'mot6', 'mot7', 'mot8', 'mot9', 'mot10']);
    page.interestDraft.set('encore');
    page.addInterest(enter());
    expect(page.interests().length).toBe(10);
    expect(page.interestDraft()).toBe('encore');
    expect(page.error()).toBe("Dix centres d'intérêt maximum.");
  });

  it('remet une pastille dans le champ et la retire du brouillon', () => {
    page.interests.set(['formule 1', 'Pokémon']);
    page.editInterest(1);
    expect(page.interestDraft()).toBe('Pokémon');
    expect(page.interests()).toEqual(['formule 1']);
    page.interestDraft.set('espace');
    page.addInterest(enter());
    expect(page.interests()).toEqual(['formule 1', 'espace']);
    page.removeInterest(0);
    expect(page.interests()).toEqual(['espace']);
    page.closeForm();
  });

  it('ouvre un enfant depuis un frère sans reprendre ses centres d\'intérêt', () => {
    page.openFrom({ ...lea, interests: ['espace'], avatarCode: 'fox', hasPhoto: false });
    expect(page.formOpen()).toBeTrue();
    expect(page.lastName()).toBe('Martin');
    expect(page.interests()).toEqual([]);
  });

  it('ferme le formulaire sans enregistrer les pastilles', async () => {
    page.openForm();
    page.interestDraft.set('dino');
    page.addInterest(enter());
    const pending = page.closeForm();
    TestBed.inject(UnsavedChangesRegistry).leaveWithoutSaving();
    await pending;
    expect(page.formOpen()).toBeFalse();
    expect(page.interests()).toEqual([]);
    http.expectNone(childrenUrl);
  });

  it('propose l’orthographe reçue, sans la montrer si la pastille est déjà là', fakeAsync(() => {
    page.onInterestInput(textEvent('p'));
    tick(400);
    expect(page.interestSuggestions()).toEqual([]);
    http.expectNone((request) => request.url.includes('interest-suggestions'));

    page.onInterestInput(textEvent('pok'));
    tick(299);
    http.expectNone((request) => request.url.includes('interest-suggestions'));
    tick(1);
    const offered = http.expectOne((request) => request.url.includes('interest-suggestions'));
    expect(offered.request.params.get('query')).toBe('pok');
    offered.flush(['Pokémon']);
    expect(page.interestSuggestions()).toEqual(['Pokémon']);

    page.pickInterest('Pokémon');
    expect(page.interests()).toEqual(['Pokémon']);
    expect(page.interestDraft()).toBe('');
    expect(page.interestSuggestions()).toEqual([]);

    page.onInterestInput(textEvent('pok'));
    tick(300);
    http.expectOne((request) => request.url.includes('interest-suggestions')).flush(['Pokémon']);
    expect(page.interestSuggestions()).toEqual([]);

    page.editInterest(0);
    expect(page.interestDraft()).toBe('Pokémon');
    expect(page.interests()).toEqual([]);
    tick(300);
    http.expectOne((request) => request.url.includes('interest-suggestions')).flush(['Pokémon']);
    expect(page.interestSuggestions()).toEqual(['Pokémon']);

    page.onInterestInput(textEvent('war'));
    tick(300);
    http.expectOne((request) => request.url.includes('interest-suggestions')).flush([]);
    expect(page.interestSuggestions()).toEqual([]);
  }));

  it('invite le parent referent et cache les boutons de gestion sinon', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[data-testid="child-delete"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="child-invite"]')).not.toBeNull();

    page.children.set([{ ...lea, referent: false, pendingInvitationCount: 0 }]);
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-delete"]')).toBeNull();
    expect(root.querySelector('[data-testid="child-deactivate"]')).toBeNull();
    expect(root.querySelector('[data-testid="child-invite"]')).toBeNull();

    page.children.set([{ ...lea, referent: true, pendingInvitationCount: 1 }]);
    fixture.detectChanges();
    const email = root.querySelector('[data-testid="child-invite-email"]') as HTMLInputElement;
    email.value = 'autre@exemple.fr';
    email.dispatchEvent(new Event('input'));
    (root.querySelector('[data-testid="child-invite"]') as HTMLButtonElement).click();
    const sent = http.expectOne(`${childrenUrl}/1/invitations`);
    expect(sent.request.body).toEqual({ email: 'autre@exemple.fr' });
    sent.flush({ message: 'Invitation envoyée' });
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
    http.expectOne(childrenUrl).flush({
      children: [{ ...lea, referent: true, pendingInvitationCount: 1 }],
      schools: [],
      curricula: [],
    });
    expectHolders(http, [1]);
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-invite-sent"]')?.textContent).toContain('Invitation envoyée');

    (root.querySelector('[data-testid="child-delete"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-invite-warning"]')?.textContent)
      .toContain('Une invitation est en attente. Retirer la fiche l\'annulera.');
  });

  it('accepte une invitation et recharge la liste', () => {
    page.invitations.set([{ id: 4, childId: 1, firstName: 'Léa', lastName: 'Martin' }]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('[data-testid="child-invitation-accept"]') as HTMLButtonElement).click();
    const accepted = http.expectOne(`${invitationsUrl}/4/accept`);
    expect(accepted.request.method).toBe('POST');
    accepted.flush({ ...lea });
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
    http.expectOne(childrenUrl).flush({ children: [lea], schools: [], curricula: [] });
    expectHolders(http, [1]);
    fixture.detectChanges();
    expect(page.children().map((item) => item.id)).toEqual([1]);
  });

  it('envoie une demande et laisse le referent en accepter une', () => {
    const root = fixture.nativeElement as HTMLElement;
    page.children.set([{ ...lea, pendingDemandeCount: 1 }]);
    fixture.detectChanges();
    (root.querySelector('[data-testid="child-delete"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-share-warning"]')?.textContent)
      .toContain("Une demande de partage est en attente. Retirer la fiche l'annulera.");
    (root.querySelector('[data-testid="child-pending-cancel"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (root.querySelector('[data-testid="child-share-email"]') as HTMLInputElement).value = 'test1@test.com';
    root.querySelector('[data-testid="child-share-email"]')!.dispatchEvent(new Event('input'));
    (root.querySelector('[data-testid="child-share-first"]') as HTMLInputElement).value = 'Léa';
    root.querySelector('[data-testid="child-share-first"]')!.dispatchEvent(new Event('input'));
    (root.querySelector('[data-testid="child-share-last"]') as HTMLInputElement).value = 'Martin';
    root.querySelector('[data-testid="child-share-last"]')!.dispatchEvent(new Event('input'));
    (root.querySelector('[data-testid="child-share-send"]') as HTMLButtonElement).click();
    const sent = http.expectOne(demandesUrl);
    expect(sent.request.method).toBe('POST');
    expect(sent.request.body).toEqual({ email: 'test1@test.com', firstName: 'Léa', lastName: 'Martin' });
    sent.flush({ message: 'Demande envoyée' });
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([{
      id: 8,
      firstName: 'Léa',
      lastName: 'Martin',
      matches: [
        { childId: 1, firstName: 'Léa', lastName: 'Martin' },
        { childId: 2, firstName: 'Léa', lastName: 'Martin' },
      ],
    }]);
    expectTransfers(http);
    http.expectOne(childrenUrl).flush({ children: [lea, noah], schools: [], curricula: [] });
    expectHolders(http, [1, 2]);
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-share-sent"]')?.textContent).toContain('Demande envoyée');
    expect(root.querySelector('[data-testid="child-share-request-label"]')?.textContent).toContain('demande pour Léa Martin');

    (root.querySelector('[data-testid="child-share-accept-1"]') as HTMLButtonElement).click();
    const accepted = http.expectOne(`${demandesUrl}/8/accept`);
    expect(accepted.request.body).toEqual({ childId: 1 });
    accepted.flush(null);
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
    http.expectOne(childrenUrl).flush({ children: [lea], schools: [], curricula: [] });
    expectHolders(http, [1]);
  });

  it('propose le transfert au parent deja sur la fiche et laisse le destinataire repondre', () => {
    const root = fixture.nativeElement as HTMLElement;
    page.holders.set({ 1: [{ userId: 4, label: 'Bea' }, { userId: 5, label: 'C' }] });
    page.children.set([{ ...lea, pendingTransferCount: 1 }, { ...noah, referent: false }]);
    fixture.detectChanges();
    const leaCard = root.querySelector('[data-testid="child-1"]') as HTMLElement;
    const noahCard = root.querySelector('[data-testid="child-2"]') as HTMLElement;
    expect(noahCard.querySelector('[data-testid="child-transfer"]')).toBeNull();
    expect(leaCard.querySelector('[data-testid="child-transfer-holder"]')?.textContent).toContain('Bea');
    expect(leaCard.querySelector('[data-testid="child-transfer-holder"]')?.textContent).toContain('C');

    (leaCard.querySelector('[data-testid="child-delete"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(leaCard.querySelector('[data-testid="child-transfer-warning"]')?.textContent)
      .toContain("Un transfert est en attente. Retirer la fiche l'annulera.");
    (leaCard.querySelector('[data-testid="child-pending-cancel"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    (leaCard.querySelector('[data-testid="child-deactivate"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(leaCard.querySelector('[data-testid="child-transfer-warning"]')).toBeNull();
    (leaCard.querySelector('[data-testid="child-pending-cancel"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const select = leaCard.querySelector('[data-testid="child-transfer-holder"]') as HTMLSelectElement;
    select.value = '5';
    select.dispatchEvent(new Event('change'));
    const message = leaCard.querySelector('[data-testid="child-transfer-message"]') as HTMLInputElement;
    message.value = 'Tu la gères ?';
    message.dispatchEvent(new Event('input'));
    (leaCard.querySelector('[data-testid="child-transfer"]') as HTMLButtonElement).click();
    const sent = http.expectOne(`${childrenUrl}/1/transferts`);
    expect(sent.request.method).toBe('POST');
    expect(sent.request.body).toEqual({ holderUserId: 5, message: 'Tu la gères ?' });
    sent.flush({ message: 'Le message est manquant.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(root.querySelector('.error')?.textContent).toContain('Le message est manquant.');

    page.transfers.set([{
      id: 7,
      childId: 1,
      firstName: 'Léa',
      lastName: 'Martin',
      message: 'Tu la gères ?',
      incoming: true,
    }]);
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-transfer-incoming"]')?.textContent).toContain('Tu la gères ?');
    (root.querySelector('[data-testid="child-transfer-accept"]') as HTMLButtonElement).click();
    const accepted = http.expectOne(`${transfersUrl}/7/accept`);
    expect(accepted.request.method).toBe('POST');
    accepted.flush(null);
    expectTransfers(http);
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    http.expectOne(childrenUrl).flush({ children: [{ ...lea, referent: false }], schools: [], curricula: [] });
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="child-transfer"]')).toBeNull();
    expect(root.querySelector('[data-testid="child-delete"]')).toBeNull();
  });

  it('enregistre les cases de classement renvoyées par la fiche', () => {
    page.edit({
      ...lea,
      age: 8,
      country: 'France',
      grade: 'CE1',
      avatarCode: 'fox',
      ranking: [
        { code: 'classe', label: 'Ma classe', checked: true },
        { code: 'annee', label: 'Mon année', checked: true },
        { code: 'pays', label: 'Mon pays', checked: true },
        { code: 'tous', label: 'Tout le monde', checked: true },
        { code: 'age', label: 'Mon âge', checked: true },
        { code: 'amitie', label: 'Amitié', checked: true },
      ],
    });
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('[data-testid="ranking-classe"]') as HTMLInputElement;
    expect(box).not.toBeNull();
    expect(box.checked).toBeTrue();
    box.checked = false;
    box.dispatchEvent(new Event('change'));
    page.save();
    const update = http.expectOne(`${childrenUrl}/1`);
    expect(update.request.method).toBe('PUT');
    update.flush({ ...lea, id: 1 });
    const ranking = http.expectOne(`${childrenUrl}/1/ranking`);
    expect(ranking.request.body).toEqual({
      classe: false,
      annee: true,
      pays: true,
      tous: true,
      age: true,
      amitie: true,
    });
    ranking.flush({ ...lea, id: 1 });
    http.expectOne(invitationsUrl).flush([]);
    http.expectOne(demandesUrl).flush([]);
    expectTransfers(http);
    http.expectOne(childrenUrl).flush({ children: [lea, noah, camille], schools: [], curricula: [] });
    expectHolders(http, [1, 2, 3]);
  });
});

const schools: ParentSchoolOption[] = [
  { id: 1, name: 'Lycée Victor Hugo', country: 'France', grades: ['6e', '5e'] },
  { id: 2, name: 'École communale', country: 'Belgique', grades: ['1re primaire'] },
];

const lycee: SchoolOption = {
  ...schools[0],
  street: '12 rue des Écoles',
  postalCode: '75005',
  city: 'Paris',
};

const paris: SchoolNormalizedAddress = {
  formattedAddress: '12 Rue des Écoles, 75005 Paris, France',
  street: 'Rue des Écoles',
  postalCode: '75005',
  city: 'Paris',
  regionCode: 'FR',
};

function nameField(root: HTMLElement): HTMLInputElement {
  return root.querySelector('[data-testid="school-picker-name"]') as HTMLInputElement;
}

function typeName(root: HTMLElement, value: string): void {
  const input = nameField(root);
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function fill(page: ParentChildrenPage): void {
  page.openForm();
  page.firstName.set('Léa');
  page.lastName.set('Martin');
  page.sex.set('FILLE');
  page.age.set('7');
  page.country.set('France');
  page.grade.set('6e');
  page.avatarCode.set('fox');
}

function textEvent(value: string): Event {
  const input = document.createElement('input');
  input.value = value;
  return { target: input } as unknown as Event;
}

function inputEvent(value: string): Event {
  const input = document.createElement('input');
  input.value = value;
  return { target: input } as unknown as Event;
}

function enter(): Event {
  return new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
}

function fileEvent(file: File): Event {
  const input = document.createElement('input');
  const list = {
    0: file,
    length: 1,
    item: (index: number) => (index === 0 ? file : null),
  } as unknown as FileList;
  Object.defineProperty(input, 'files', { value: list });
  return { target: input } as unknown as Event;
}

function longestSide(src: string | null): Promise<number> {
  return loadImage(src ?? '').then((image) => Math.max(image.naturalWidth, image.naturalHeight));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image'));
    image.src = src;
  });
}

async function waitForCrop(page: ParentChildrenPage, fixture: ComponentFixture<ParentChildrenPage>): Promise<void> {
  for (let attempt = 0; attempt < 40; attempt++) {
    fixture.detectChanges();
    page.confirmCrop();
    if (page.photoBase64()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Le recadrage n’est pas prêt.');
}

function squarePng(size: number): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('canvas');
  }
  ctx.fillStyle = '#c33';
  ctx.fillRect(0, 0, size, size);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('blob'));
        return;
      }
      resolve(new File([blob], 'photo.png', { type: 'image/png' }));
    }, 'image/png');
  });
}
