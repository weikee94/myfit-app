import { useParams, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/state";
import { Page, PageHeader } from "@/components/layout/Page";
import ExerciseDemo from "@/components/exercise/ExerciseDemo";
import ProgressionSuggestionCard from "@/components/progression/ProgressionSuggestionCard";
import ProgressionRuleForm from "@/components/progression/ProgressionRuleForm";
import { useExercise } from "@/hooks/useExercises";
import { useAuth } from "@/hooks/useAuth";
import { useProgressionSuggestion } from "@/hooks/useProgression";

export default function ExerciseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: exercise, isLoading } = useExercise(id!);
  const { data: progData } = useProgressionSuggestion(user?.id ?? "", id ?? "");

  if (isLoading) return <LoadingState />;
  if (!exercise) return <EmptyState>Exercise not found.</EmptyState>;

  return (
    <Page>
      <PageHeader
        title={exercise.name}
        onBack={() => navigate(-1)}
        actions={<Badge variant={exercise.category} className="capitalize">{exercise.category}</Badge>}
      />

      {exercise.demo_url && (
        <ExerciseDemo demoUrl={exercise.demo_url} demoType={exercise.demo_type} title={exercise.name} />
      )}

      {exercise.muscle_groups.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {exercise.muscle_groups.map((m) => (
            <span key={m} className="rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize">{m}</span>
          ))}
        </div>
      )}

      {exercise.triathlon_benefit && (
        <Card>
          <CardContent>
            <p className="eyebrow mb-1">Triathlon Benefit</p>
            <p className="text-sm">{exercise.triathlon_benefit}</p>
          </CardContent>
        </Card>
      )}

      {exercise.instructions && (
        <Card>
          <CardContent>
            <p className="eyebrow mb-1">How to Perform</p>
            <p className="whitespace-pre-line text-sm leading-relaxed">{exercise.instructions}</p>
          </CardContent>
        </Card>
      )}

      {progData && (
        <ProgressionSuggestionCard exerciseName={exercise.name} suggestion={progData.suggestion} />
      )}

      {user && exercise.category === "strength" && (
        <ProgressionRuleForm key={exercise.id} userId={user.id} exerciseId={exercise.id} />
      )}
    </Page>
  );
}
