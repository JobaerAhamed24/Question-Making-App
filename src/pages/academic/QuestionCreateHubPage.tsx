import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, FilePlus2, GraduationCap } from 'lucide-react';
import { Card } from '../../components/ui/Primitives';
import { useSiteLang } from '../../contexts/ThemeContext';

export function QuestionCreateHubPage() {
  const { isEn } = useSiteLang();

  return (
    <div className="space-y-8 font-bangla text-[#F3EEE3]">
      {/* Page Header */}
      <div className="border-b border-[#D4A853]/18 pb-5">
        <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-[#D4A853]">
          <FilePlus2 className="h-4 w-4" />
          <span>{isEn ? 'QUESTION PAPER BUILDER PORTAL' : 'প্রশ্নপত্র তৈরি পোর্টাল'}</span>
        </div>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold gold-text-gradient">
          {isEn ? 'Create Question Paper' : 'প্রশ্ন তৈরি'}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-[#B8C0CE] max-w-2xl">
          {isEn
            ? 'Choose the type of question paper you would like to generate.'
            : 'আপনি কোন ধরনের প্রশ্নপত্র তৈরি করতে চান তা নির্বাচন করুন।'}
        </p>
      </div>

      {/* Two Main Choice Buttons / Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Card 1: Academic */}
        <Link to="/academic" className="group block focus:outline-none">
          <Card className="h-full p-6 sm:p-8 flex flex-col justify-between gap-6 border-[#D4A853]/25 transition-all duration-200 group-hover:border-[#EAC779] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_36px_rgba(212,168,83,0.12)]">
            <div className="space-y-4">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-xl border border-[#D4A853]/40 bg-[#D4A853]/12 text-[#EAC779] transition-colors group-hover:bg-[#D4A853]/20">
                <BookOpen className="h-7 w-7" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F5EFE2] group-hover:text-[#EAC779] transition-colors">
                  {isEn ? 'Academic' : 'একাডেমিক'}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#B8C0CE] leading-relaxed">
                  {isEn
                    ? 'Build Bangla Version & English Version question papers for Classes 1–12 following the NCTB curriculum.'
                    : 'প্রথম শ্রেণি থেকে নবম-দশম ও একাদশ-দ্বাদশ শ্রেণির NCTB পাঠ্যক্রম অনুযায়ী বাংলা ও English Version প্রশ্নপত্র তৈরি করুন।'}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <span className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg gold-btn px-6 py-3 text-base font-bold">
                <span>{isEn ? 'Open Academic Builder' : 'একাডেমিক'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Card>
        </Link>

        {/* Card 2: Admission */}
        <Link to="/admission" className="group block focus:outline-none">
          <Card className="h-full p-6 sm:p-8 flex flex-col justify-between gap-6 border-[#D4A853]/25 transition-all duration-200 group-hover:border-[#EAC779] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_36px_rgba(212,168,83,0.12)]">
            <div className="space-y-4">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-xl border border-[#D4A853]/40 bg-[#D4A853]/12 text-[#EAC779] transition-colors group-hover:bg-[#D4A853]/20">
                <GraduationCap className="h-7 w-7" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F5EFE2] group-hover:text-[#EAC779] transition-colors">
                  {isEn ? 'Admission' : 'অ্যাডমিশন'}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#B8C0CE] leading-relaxed">
                  {isEn
                    ? 'Generate topic-wise and previous-year admission test papers for University, Engineering (BUET/CKRUET), and Medical.'
                    : 'বিশ্ববিদ্যালয়, প্রকৌশল (BUET/CKRUET) এবং মেডিকেল ভর্তি পরীক্ষার বিগত বছর ও টপিকভিত্তিক প্রশ্নপত্র তৈরি করুন।'}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <span className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg gold-btn px-6 py-3 text-base font-bold">
                <span>{isEn ? 'Open Admission Builder' : 'অ্যাডমিশন'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Card>
        </Link>
      </div>
    </div>
  );
}
